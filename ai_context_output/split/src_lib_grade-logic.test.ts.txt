import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import fc from 'fast-check';
import {
    calculateGraduationYearFromDob,
    getCurrentFiscalYear,
    calculateGraduationYear,
    getGradeLabel,
    DEFAULT_GRADE_CONFIG
} from './grade-logic';

describe('学年計算ロジック (grade-logic)', () => {

    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    describe('getCurrentFiscalYear (現在の年度計算)', () => {
        it('4月1日始まりの場合、3月31日は前年度になる', () => {
            vi.setSystemTime(new Date('2024-03-31T12:00:00+09:00'));
            expect(getCurrentFiscalYear(4, 1)).toBe(2023);
        });

        it('4月1日始まりの場合、4月1日は新年度になる', () => {
            vi.setSystemTime(new Date('2024-04-01T00:00:00+09:00'));
            expect(getCurrentFiscalYear(4, 1)).toBe(2024);
        });

        it('9月1日始まりの場合、8月31日は前年度', () => {
            vi.setSystemTime(new Date('2024-08-31T23:59:59+09:00'));
            expect(getCurrentFiscalYear(9, 1)).toBe(2023);
        });
        
        it('日付が変わる境界値(JST)での動作確認', () => {
            // 2024-01-01 00:00:00 JST -> UTCでは 2023-12-31 15:00:00
            vi.setSystemTime(new Date('2023-12-31T15:00:00Z')); 
            expect(getCurrentFiscalYear(4, 1)).toBe(2023);
        });
    });

    describe('calculateGraduationYear (オフセットからの計算)', () => {
        it('現在の年度 + オフセット で計算されること', () => {
            vi.setSystemTime(new Date('2024-04-01T00:00:00+09:00'));
            expect(calculateGraduationYear(0, 4, 1)).toBe(2024);
            expect(calculateGraduationYear(12, 4, 1)).toBe(2036);
        });
    });

    describe('getGradeLabel (学年ラベル取得)', () => {
        beforeEach(() => {
            vi.setSystemTime(new Date('2024-04-01T00:00:00+09:00'));
        });

        it('卒業年度がnullなら空文字を返す', () => {
            expect(getGradeLabel(null)).toBe('');
        });

        it('設定にある学年はそのラベルを返す', () => {
            expect(getGradeLabel(2024)).toBe('小6');
            expect(getGradeLabel(2029)).toBe('小1');
        });

        it('設定にない範囲は自動生成ロジックで返す', () => {
            expect(getGradeLabel(2023)).toBe('中1');
            expect(getGradeLabel(2020)).toBe('高1');
            expect(getGradeLabel(2014)).toBe('大4');
        });
        
        it('幼稚園・未就園児の範囲も正しく返す', () => {
             expect(getGradeLabel(2030)).toBe('年長'); // offset 6
             expect(getGradeLabel(2031)).toBe('年中'); // offset 7
             expect(getGradeLabel(2032)).toBe('年少'); // offset 8
             expect(getGradeLabel(2033)).toBe('2歳児'); // offset 9
             expect(getGradeLabel(2034)).toBe('1歳児'); // offset 10
             expect(getGradeLabel(2035)).toBe('0歳児'); // offset 11
        });

        it('設定が空の場合、小学校も自動生成ロジックで返す', () => {
            expect(getGradeLabel(2024, [], 4, 1)).toBe('小6');
        });

        it('範囲外は「XX卒」と表示する', () => {
            expect(getGradeLabel(1990)).toBe('OB/OG');
            expect(getGradeLabel(2036)).toBe('2036卒');
        });
    });

    describe('calculateGraduationYearFromDob (誕生日から卒業年度)', () => {
        it('4月1日区切り: 4月1日生まれは新年度 (2012-04-01)', () => {
            const result = calculateGraduationYearFromDob('2012-04-01', 12, 4, 1);
            expect(result).toBe(2024);
        });

        it('4月1日区切り: 3月31日生まれは前年度 (2012-03-31)', () => {
            const result = calculateGraduationYearFromDob('2012-03-31', 12, 4, 1);
            expect(result).toBe(2023);
        });
        
        it('4月2日区切り: 4月1日生まれは前年度 (日本の学校仕様)', () => {
            const result = calculateGraduationYearFromDob('2012-04-01', 12, 4, 2);
            expect(result).toBe(2023);
        });

        it('日付文字列が無効な場合は0を返す', () => {
            expect(calculateGraduationYearFromDob('invalid')).toBe(0);
            expect(calculateGraduationYearFromDob('')).toBe(0); // 空文字
            expect(calculateGraduationYearFromDob('2020-13-40')).toBe(0); // 月あふれ
            expect(calculateGraduationYearFromDob('2021-02-29')).toBe(0); // うるう年でない
            expect(calculateGraduationYearFromDob('2021-04-31')).toBe(0); // 日あふれ
        });

        it('うるう年の2月29日は有効', () => {
            expect(calculateGraduationYearFromDob('2020-02-29', 12, 4, 1)).not.toBe(0);
        });

        it('数値ではないハイフン区切り文字列は0を返す', () => {
            expect(calculateGraduationYearFromDob('a-b-c', 12, 4, 1)).toBe(0);
        });

        it('ドット区切りなどサポート外の形式は0を返す', () => {
            expect(calculateGraduationYearFromDob('2012.10.25', 12, 4, 1)).toBe(0);
        });

        it('スラッシュ区切り日付文字列も解析できる', () => {
            const result = calculateGraduationYearFromDob('2012/10/25', 12, 4, 1);
            expect(result).toBe(2024);
        });

        it('【プロパティテスト】計算結果の整合性チェック', () => {
            fc.assert(
                fc.property(
                    fc.date({ min: new Date('1900-01-01'), max: new Date('2100-12-31') }),
                    (date) => {
                        if (Number.isNaN(date.getTime())) return;

                        const year = date.getFullYear();
                        const month = date.getMonth() + 1;
                        const day = date.getDate();
                        // 必ず YYYY-MM-DD 形式で生成
                        const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

                        const graduationYear = calculateGraduationYearFromDob(dateStr, 12, 4, 1);

                        expect(graduationYear).not.toBeNaN();
                        const diff = graduationYear - year;
                        expect([11, 12]).toContain(diff);
                    }
                ),
                { numRuns: 500 }
            );
        });
    });
});