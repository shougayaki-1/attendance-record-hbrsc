const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const glob = require('glob');
const { GoogleGenerativeAI } = require("@google/generative-ai");

// --- 環境設定 ---
const envLocalPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envLocalPath)) {
    require('dotenv').config({ path: envLocalPath });
} else {
    require('dotenv').config();
}

const CONFIG = {
    sourcePattern: '{src,supabase}/**/*.{js,ts,tsx,sql}',
    ignore: [
        '**/node_modules/**',
        '**/.next/**',
        '**/*.d.ts',
        '**/*.test.ts',
        '**/dist/**',
        'src/components/ui/**',
    ],
    outputDir: './docs/generated',
    indexFile: './docs/README.md',
    llmFilePath: './docs/llms.txt',
    modelName: "gemini-2.5-flash-lite", // gemini-1.5-flash推奨

    // 【重要】基本の待機時間を 4秒 に延長 (15 RPM = 60s/15 = 4s)
    sleepMs: 100
};

if (!process.env.GEMINI_API_KEY) {
    console.error("❌ GEMINI_API_KEY missing.");
    process.exit(1);
}

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: CONFIG.modelName });

const calculateHash = (content) => crypto.createHash('md5').update(content).digest('hex');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// --- API呼び出し (リトライロジック付き) ---
async function generateDocWithRetry(filePath, code, hash, retryCount = 0) {
    const isSql = filePath.endsWith('.sql');

    let typeInstruction = "";
    if (isSql) {
        typeInstruction = "DB定義ファイルです。テーブル間のリレーション図（Mermaid erDiagram）と、RLSポリシーのセキュリティ意図を含めてください。";
    } else if (filePath.includes('actions/')) {
        typeInstruction = "Server Actionsです。処理フロー図（Mermaid flowchart TD）を含め、認証・バリデーション・DB操作の流れを可視化してください。";
    } else if (filePath.includes('page.tsx')) {
        typeInstruction = "Next.jsのページコンポーネントです。画面の構成要素と、どのようなデータをfetchしているかを解説してください。";
    }

    const prompt = `
あなたは優秀なテクニカルライター兼ソフトウェアアーキテクトです。
以下のコードの「開発ドキュメント」をMarkdown形式で作成してください。
**人間が読んで理解しやすく、かつAIが仕様を把握しやすい**構成にしてください。

## 対象ファイル
${filePath}

## ソースコード
\`\`\`
${code}
\`\`\`

## 出力フォーマット (Markdown)
以下のセクション構成を厳守してください。

---
source_hash: ${hash}
---

# [ファイル名] の解説

## 1. 概要
(このファイルが何をするものか、非エンジニアでも分かるように3行以内で)

## 2. 設計意図と役割
(なぜこのコードが必要なのか、アーキテクチャ上の役割、使用している技術スタックの意図)

## 3. ロジックフロー / 構造図 (Mermaid)
(複雑なロジックやデータ構造がある場合、mermaid記法で図解してください。単純な場合は省略可)
\`\`\`mermaid
...
\`\`\`

## 4. 主要な関数・コンポーネント
- **名前**: 役割と入出力
- ...

## 5. データモデル・依存関係
- 利用しているSupabaseテーブル
- インポートしている主要ライブラリ
- 依存している環境変数

## 6. セキュリティ・パフォーマンス上の注意点
(RLS、キャッシュ戦略、バリデーションなど、開発者が注意すべき点)

---
`;

    try {
        const result = await model.generateContent(prompt);
        return result.response.text();
    } catch (error) {
        // 429エラー (Too Many Requests) の場合
        if (error.message.includes('429') || error.status === 429) {
            const waitSeconds = 70; // 安全のため70秒待つ
            console.log(`\n⚠️ Rate Limit Hit (429). Waiting ${waitSeconds}s before retry...`);

            if (retryCount >= 3) {
                console.error(`❌ ${filePath}: リトライ回数上限を超えました。スキップします。`);
                return null;
            }

            await sleep(waitSeconds * 1000);
            console.log(`🔄 Retrying ${filePath}...`);
            return generateDocWithRetry(filePath, code, hash, retryCount + 1);
        }

        console.error(`\n❌ 生成エラー (${filePath}): ${error.message}`);
        return null;
    }
}

function generateIndex(files) {
    let content = `# 開発ドキュメント一覧\n\n最終更新: ${new Date().toLocaleString()}\n\n`;
    content += `このドキュメントはソースコードからAIによって自動生成されています。\n\n`;

    const tree = {};
    files.forEach(f => {
        const dir = path.dirname(f);
        if (!tree[dir]) tree[dir] = [];
        tree[dir].push(f);
    });

    const sortedDirs = Object.keys(tree).sort();

    for (const dir of sortedDirs) {
        content += `### 📂 ${dir}\n`;
        tree[dir].forEach(file => {
            const fileName = path.basename(file);
            const linkPath = `./generated/${file}.md`;
            content += `- [${fileName}](${linkPath})\n`;
        });
        content += `\n`;
    }

    return content;
}

// --- メイン処理 ---
async function main() {
    console.log("==========================================");
    console.log("🚀 ドキュメント生成 (Rate Limit対策版)");
    console.log("==========================================\n");

    const files = glob.sync(CONFIG.sourcePattern, { ignore: CONFIG.ignore });

    if (files.length === 0) return;

    if (!fs.existsSync(CONFIG.outputDir)) fs.mkdirSync(CONFIG.outputDir, { recursive: true });
    if (!fs.existsSync(path.dirname(CONFIG.indexFile))) fs.mkdirSync(path.dirname(CONFIG.indexFile), { recursive: true });

    let processedCount = 0;
    let fullContext = `# Project Context (AI Read-Only)\n\n`;

    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const code = fs.readFileSync(file, 'utf-8');
        const currentHash = calculateHash(code);

        const docPath = path.join(CONFIG.outputDir, `${file}.md`);
        const docDir = path.dirname(docPath);
        if (!fs.existsSync(docDir)) fs.mkdirSync(docDir, { recursive: true });

        process.stdout.write(`[${i + 1}/${files.length}] ${file} ... `);

        let docContent = "";

        if (fs.existsSync(docPath)) {
            const existing = fs.readFileSync(docPath, 'utf-8');
            const match = existing.match(/source_hash: ([a-f0-9]+)/);
            if (match && match[1] === currentHash) {
                console.log("⏩ Skip");
                docContent = existing;
            }
        }

        if (!docContent) {
            console.log("✨ Generating...");
            // リトライ付き生成関数を呼び出す
            docContent = await generateDocWithRetry(file, code, currentHash);

            if (docContent) {
                fs.writeFileSync(docPath, docContent);
                processedCount++;
                // 成功後も基本のウェイトを入れる
                await sleep(CONFIG.sleepMs);
            }
        }

        if (docContent) {
            fullContext += `\n\n## File: ${file}\n${docContent}\n`;
        }
    }

    fs.writeFileSync(CONFIG.llmFilePath, fullContext);
    const indexContent = generateIndex(files);
    fs.writeFileSync(CONFIG.indexFile, indexContent);

    console.log("\n==========================================");
    console.log(`✅ 完了: ${processedCount}ファイルを更新`);
    console.log(`📖 人間用目次: ${CONFIG.indexFile}`);
    console.log(`🤖 AI用コンテキスト: ${CONFIG.llmFilePath}`);
    console.log("==========================================");
}

main();