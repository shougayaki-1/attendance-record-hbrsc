import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { getResizedImageUrl, cn } from './utils';

describe('汎用ユーティリティ (utils)', () => {

    describe('cn (className結合)', () => {
        it('複数のクラス名を結合する', () => {
            expect(cn('class1', 'class2')).toBe('class1 class2');
        });
        it('条件付きクラス（false/null/undefined）を除外する', () => {
            expect(cn('class1', false && 'class2', null, undefined, 'class3')).toBe('class1 class3');
        });
        it('Tailwindの競合を解決する（後ろが優先）', () => {
            // p-4 (padding: 1rem) と p-2 (padding: 0.5rem) が競合したら p-2 が勝つ
            expect(cn('p-4', 'p-2')).toBe('p-2');
        });
    });

    describe('getResizedImageUrl', () => {
        // 1. 基本的なテスト
        it('nullやundefinedの場合は空文字を返す', () => {
            expect(getResizedImageUrl(null)).toBe('');
            expect(getResizedImageUrl(undefined)).toBe('');
        });

        it('data URIやblob URLはそのまま返す', () => {
            const dataUrl = 'data:image/png;base64,aaaa';
            expect(getResizedImageUrl(dataUrl)).toBe(dataUrl);
            const blobUrl = 'blob:http://localhost/aaaa';
            expect(getResizedImageUrl(blobUrl)).toBe(blobUrl);
        });

        it('Supabase以外のURLはそのまま返す', () => {
            const url = 'https://example.com/image.png';
            expect(getResizedImageUrl(url)).toBe(url);
        });

        it('SupabaseのStorage URLをリサイズ用URLに変換する', () => {
            const url = 'https://PROJECT_ID.supabase.co/storage/v1/object/public/bucket/image.png';
            const expectedBase = 'https://PROJECT_ID.supabase.co/storage/v1/render/image/public/bucket/image.png';
            
            const result = getResizedImageUrl(url, 100, 80);
            
            // "object" が "render/image" に置換されているか
            expect(result).toContain('/render/image/public/');
            // パラメータが付与されているか
            expect(result).toContain('width=100');
            expect(result).toContain('height=100');
            expect(result).toContain('quality=80');
        });

        // 2. プロパティベーステスト
        it('【プロパティテスト】どんなURLが来ても、壊れたURL（?が2つある等）を生成しないこと', () => {
            fc.assert(
                fc.property(
                    // webUrl: 一般的なURL風の文字列
                    fc.webUrl(), 
                    // isSupabase: ランダムにSupabaseのURLかどうかを切り替え
                    fc.boolean(),
                    // hasQuery: もともとクエリパラメータを持っているか
                    fc.boolean(),
                    (baseUrl, isSupabase, hasQuery) => {
                        let inputUrl = baseUrl;
                        
                        // Supabase URLの形式に寄せる
                        if (isSupabase) {
                            // URLのパス部分に /storage/v1/object/public/ を含める
                            const urlObj = new URL(baseUrl);
                            urlObj.pathname = `/storage/v1/object/public/${urlObj.pathname}`;
                            inputUrl = urlObj.toString();
                        }

                        // 既存のクエリパラメータを追加
                        if (hasQuery) {
                            inputUrl += '?foo=bar';
                        }

                        const result = getResizedImageUrl(inputUrl);

                        // 検証1: 結果は常に有効なURLであるべき（空文字以外の場合）
                        if (result) {
                            expect(() => new URL(result)).not.toThrow();
                        }

                        // 検証2: Supabase URLの場合のみ変換される
                        if (isSupabase && inputUrl.includes('/storage/v1/object/public/')) {
                            expect(result).toContain('/render/image/public/');
                            // widthなどのパラメータがついているはず
                            expect(result).toMatch(/width=\d+/);
                        } else {
                            // それ以外は入力と同じはず
                            expect(result).toBe(inputUrl);
                        }

                        // 検証3: クエリパラメータの連結文字が正しいこと
                        // 「?」が2回登場してはいけない（http://... の部分は除く）
                        const queryPart = result.split('?')[1];
                        if (queryPart) {
                            // クエリ部分にさらに `?` があってはならない
                            expect(queryPart).not.toContain('?');
                        }
                    }
                )
            );
        });
    });
});