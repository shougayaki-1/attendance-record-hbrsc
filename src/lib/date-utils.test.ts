import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { formatJst, shouldHideTime, isSameDayJst, toJstDate } from './date-utils';

describe('日付ユーティリティ (date-utils)', () => {

    describe('formatJst', () => {
        it('UTCの日時をJST(+9時間)としてフォーマットする', () => {
            const utcDate = '2024-01-01T00:00:00Z';
            expect(formatJst(utcDate, 'yyyy-MM-dd HH:mm')).toBe('2024-01-01 09:00');
        });

        it('nullやundefinedが来たら空文字を返す', () => {
            expect(formatJst(null, 'yyyy')).toBe('');
            expect(formatJst(undefined, 'yyyy')).toBe('');
        });

        it('無効な日付文字列が来てもクラッシュせず空文字を返す', () => {
            expect(formatJst('invalid-date', 'yyyy')).toBe('');
        });

        it('【プロパティテスト】現実的な日付範囲なら、JST(+9)の時間差が維持されていること', () => {
            fc.assert(
                fc.property(
                    fc.date({ min: new Date('1970-01-01'), max: new Date('2099-12-31') }),
                    (date) => {
                        const formattedHourStr = formatJst(date, 'H');
                        if (formattedHourStr === "") return;
                        const formattedHour = parseInt(formattedHourStr, 10);
                        const utcHour = date.getUTCHours();
                        const expectedJstHour = (utcHour + 9) % 24;
                        expect(formattedHour).toBe(expectedJstHour);
                    }
                )
            );
        });
    });

    describe('isSameDayJst', () => {
        it('同じ日のJSTであればtrueを返す', () => {
            const dateStr = '2024-01-01T15:00:00Z'; 
            const targetDate = toJstDate(dateStr);
            expect(isSameDayJst(dateStr, targetDate)).toBe(true);
        });

        it('ターゲット日付が未定義ならfalse', () => {
            expect(isSameDayJst('2024-01-01', undefined)).toBe(false);
        });

        // ★追加: ターゲット日付が無効な場合
        it('ターゲット日付が無効(Invalid Date)ならfalse', () => {
            expect(isSameDayJst('2024-01-01', new Date('invalid'))).toBe(false);
        });

        it('入力日付文字列が無効ならfalse', () => {
            expect(isSameDayJst('', new Date())).toBe(false);
            expect(isSameDayJst('invalid-date', new Date())).toBe(false);
        });
    });

    describe('toJstDate', () => {
        it('UTC文字列をJST相当の時刻を持つDateオブジェクトに変換する', () => {
            const utcStr = '2024-01-01T00:00:00Z';
            const jstDate = toJstDate(utcStr);
            
            const original = new Date(utcStr);
            const localOffsetMinutes = original.getTimezoneOffset();
            const jstOffsetMilliseconds = 9 * 60 * 60 * 1000;
            const expectedTime = original.getTime() + jstOffsetMilliseconds + (localOffsetMinutes * 60 * 1000);
            
            expect(jstDate.getTime()).toBe(expectedTime);
        });

        it('無効な日付文字列ならInvalid Dateを返す', () => {
            const result = toJstDate('invalid');
            expect(Number.isNaN(result.getTime())).toBe(true);
        });
    });

    describe('shouldHideTime', () => {
        it('開始時間がJST 00:00 かつ 終了時間が未定の場合、trueを返す', () => {
            const startAt = '2024-01-01T15:00:00Z'; // UTC 15:00 = JST 00:00
            expect(shouldHideTime(startAt, null)).toBe(true);
        });
        
        it('無効な日付ならfalse', () => {
             expect(shouldHideTime('invalid', null)).toBe(false);
        });

        it('プロパティテスト: ランダムな日時', () => {
            fc.assert(
                fc.property(
                    fc.date({ min: new Date('1970-01-01'), max: new Date('2099-12-31') }),
                    fc.option(fc.date({ min: new Date('1970-01-01'), max: new Date('2099-12-31') })),
                    (startAt, endAt) => {
                        if (Number.isNaN(startAt.getTime())) return;
                        if (endAt && Number.isNaN(endAt.getTime())) return;

                        const result = shouldHideTime(startAt, endAt);
                        const utcHour = startAt.getUTCHours();
                        const utcMinute = startAt.getUTCMinutes();
                        const isJstMidnight = ((utcHour + 9) % 24 === 0) && (utcMinute === 0);
                        const expected = isJstMidnight && !endAt;
                        expect(result).toBe(expected);
                    }
                )
            );
        });
    });
});