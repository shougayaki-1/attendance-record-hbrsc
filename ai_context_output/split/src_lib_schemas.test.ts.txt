import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { z } from 'zod';
import { eventSchema, memberSchema, loginSchema, teamConfigSchema } from './schemas';

describe('入力バリデーション (schemas)', () => {

    describe('memberSchema (メンバー登録)', () => {
        // 1. 基本的なテスト
        it('正常なデータならパスする', () => {
            const validData = {
                teamId: '00000000-0000-0000-0000-000000000000', // UUID形式
                name: 'テスト太郎',
                role: 'general'
            };
            const result = memberSchema.safeParse(validData);
            expect(result.success).toBe(true);
        });

        it('名前が空ならエラーになる', () => {
            const invalidData = {
                teamId: '00000000-0000-0000-0000-000000000000',
                name: '', // 空文字
            };
            const result = memberSchema.safeParse(invalidData);
            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.error.flatten().fieldErrors.name).toBeDefined();
            }
        });

        // 2. プロパティベーステスト（文字数制限の境界値チェック）
        it('【プロパティテスト】名前が51文字以上なら必ずエラーになること', () => {
            fc.assert(
                fc.property(
                    // 51文字以上のランダムな文字列を生成
                    fc.string({ minLength: 51 }), 
                    fc.uuid(),
                    (longName, uuid) => {
                        const data = {
                            teamId: uuid,
                            name: longName,
                        };
                        const result = memberSchema.safeParse(data);
                        expect(result.success).toBe(false);
                    }
                )
            );
        });
    });

    describe('loginSchema (メールアドレス正規化)', () => {
        it('メールアドレスの前後の空白は自動的に削除（トリム）され、小文字化されること', () => {
            const input = {
                email: '  Test.User@Example.com  ',
                password: 'password123'
            };
            const result = loginSchema.safeParse(input);
            
            expect(result.success).toBe(true);
            if (result.success) {
                // 正規化の検証
                expect(result.data.email).toBe('test.user@example.com');
            }
        });

        it('【プロパティテスト】どんなメールアドレスでも、正規化後は必ず小文字であること', () => {
            fc.assert(
                fc.property(
                    fc.emailAddress(), // ランダムな有効メールアドレス
                    fc.string({ minLength: 1 }), // パスワード
                    (email, password) => {
                        // Zodが受け入れない形式のメールアドレスはテスト対象外とする
                        if (!z.string().email().safeParse(email).success) return;

                        // メールアドレスをわざと大文字交じりにする
                        const mixedCaseEmail = email.split('').map(c => Math.random() > 0.5 ? c.toUpperCase() : c).join('');
                        const paddedEmail = `  ${mixedCaseEmail}  `; // 空白もつける

                        const result = loginSchema.safeParse({ email: paddedEmail, password });

                        // バリデーション自体は成功するはず
                        expect(result.success).toBe(true);
                        
                        if (result.success) {
                            // 正規化結果が期待通りか検証
                            expect(result.data.email).toBe(email.toLowerCase());
                            expect(result.data.email).not.toContain(' '); // 空白がないこと
                        }
                    }
                )
            );
        });

        // ★追加: 文字列以外が渡された場合のテスト (preprocessの分岐網羅)
        it('文字列以外が渡された場合はそのままバリデーションに回されエラーになる', () => {
            const result = loginSchema.safeParse({ email: 12345, password: 'pw' });
            expect(result.success).toBe(false);
        });
    });

    describe('eventSchema (イベント作成)', () => {
        it('【プロパティテスト】終了日時が開始日時より前でもスキーマ自体はパスする（バリデーションは別途必要だが型としてはOK）', () => {
            fc.assert(
                fc.property(
                    fc.uuid(),
                    // 極端な日付（5桁の年など）を避ける
                    fc.date({ min: new Date('1900-01-01'), max: new Date('9999-12-31') }),
                    fc.date({ min: new Date('1900-01-01'), max: new Date('9999-12-31') }),
                    (uuid, start, end) => {
                        if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return;

                        const data = {
                            teamId: uuid,
                            title: 'Test Event',
                            eventType: 'practice',
                            startAt: start.toISOString(),
                            endAt: end.toISOString()
                        };
                        const result = eventSchema.safeParse(data);
                        expect(result.success).toBe(true);
                    }
                )
            );
        });
    });

    describe('teamConfigSchema (チーム設定)', () => {
        it('gradeConfigが空の場合はパスする', () => {
            const data = {
                teamId: '00000000-0000-0000-0000-000000000000',
                name: 'Test Team',
                fiscalMonth: 4,
                fiscalDay: 1,
                // gradeConfigなし
            };
            const result = teamConfigSchema.safeParse(data);
            expect(result.success).toBe(true);
        });

        it('gradeConfigが正しいJSON文字列ならパスする', () => {
            const validJson = JSON.stringify([{ label: '小6', offset: 0 }]);
            const data = {
                teamId: '00000000-0000-0000-0000-000000000000',
                name: 'Test Team',
                fiscalMonth: 4,
                fiscalDay: 1,
                gradeConfig: validJson
            };
            const result = teamConfigSchema.safeParse(data);
            expect(result.success).toBe(true);
        });

        it('gradeConfigが不正なJSONならエラーになる', () => {
            const data = {
                teamId: '00000000-0000-0000-0000-000000000000',
                name: 'Test Team',
                fiscalMonth: 4,
                fiscalDay: 1,
                gradeConfig: '{ invalid json }'
            };
            const result = teamConfigSchema.safeParse(data);
            expect(result.success).toBe(false);
        });

        it('gradeConfigのスキーマ（label/offset）が合っていない場合もエラーになる', () => {
            const invalidSchemaJson = JSON.stringify([{ label: '小6' }]); // offsetがない
            const data = {
                teamId: '00000000-0000-0000-0000-000000000000',
                name: 'Test Team',
                fiscalMonth: 4,
                fiscalDay: 1,
                gradeConfig: invalidSchemaJson
            };
            const result = teamConfigSchema.safeParse(data);
            expect(result.success).toBe(false);
        });
    });
});