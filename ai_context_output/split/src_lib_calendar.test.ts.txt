import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { getGoogleCalendarUrl, generateICSContent } from './calendar';

describe('カレンダー連携 (calendar)', () => {

    describe('getGoogleCalendarUrl', () => {
        it('Googleカレンダー追加用のURLを生成する', () => {
            const event = {
                title: '練習試合',
                start_at: '2024-01-01T09:00:00Z',
                end_at: '2024-01-01T12:00:00Z',
                location: '市民グラウンド',
                description: '集合: 8:30'
            };
            const urlStr = getGoogleCalendarUrl(event);
            
            const url = new URL(urlStr);

            expect(url.origin + url.pathname).toBe('https://www.google.com/calendar/render');
            expect(url.searchParams.get('action')).toBe('TEMPLATE');
            expect(url.searchParams.get('text')).toBe('練習試合');
            expect(url.searchParams.get('dates')).toBe('20240101T090000Z/20240101T120000Z');
            expect(url.searchParams.get('location')).toBe('市民グラウンド');
            expect(url.searchParams.get('details')).toBe('集合: 8:30');
        });

        it('終了時間がnullの場合は開始時間の1時間後になる', () => {
             const event = {
                title: '練習',
                start_at: '2024-01-01T09:00:00Z',
                end_at: null,
                location: null,
                description: null
            };
            const urlStr = getGoogleCalendarUrl(event);
            const url = new URL(urlStr);
            
            // 09:00 -> 10:00
            expect(url.searchParams.get('dates')).toBe('20240101T090000Z/20240101T100000Z');
        });

        // プロパティテスト
        it('【プロパティテスト】どんな入力でも有効なURLパラメータが生成されること', () => {
             fc.assert(
                fc.property(
                    fc.record({
                        title: fc.string(),
                        // ★修正: .filter() を追加して無効な日付を除外してからISO変換する
                        start_at: fc.date({ min: new Date('1970-01-01'), max: new Date('2099-12-31') })
                            .filter(d => !isNaN(d.getTime()))
                            .map(d => d.toISOString()),
                        end_at: fc.option(
                            fc.date({ min: new Date('1970-01-01'), max: new Date('2099-12-31') })
                            .filter(d => !isNaN(d.getTime()))
                            .map(d => d.toISOString())
                        ),
                        location: fc.option(fc.string()),
                        description: fc.option(fc.string())
                    }),
                    (event) => {
                        const urlStr = getGoogleCalendarUrl(event);
                        const url = new URL(urlStr);
                        
                        expect(url.hostname).toBe('www.google.com');
                        expect(url.searchParams.get('text')).toBe(event.title);
                        expect(url.searchParams.get('dates')).toMatch(/^\d{8}T\d{6}Z\/\d{8}T\d{6}Z$/);
                    }
                )
            );
        });
    });

    describe('generateICSContent', () => {
        it('iCal形式のテキストを生成する', () => {
            const event = {
                title: 'ミーティング',
                start_at: '2024-02-01T19:00:00Z',
                end_at: '2024-02-01T21:00:00Z',
                location: '部室',
                description: '議題:\n- 合宿について'
            };
            const ics = generateICSContent(event);

            expect(ics).toContain('BEGIN:VCALENDAR');
            expect(ics).toContain('VERSION:2.0');
            expect(ics).toContain('BEGIN:VEVENT');
            expect(ics).toContain('SUMMARY:ミーティング');
            expect(ics).toContain('DTSTART:20240201T190000Z');
            expect(ics).toContain('DTEND:20240201T210000Z');
            expect(ics).toContain('LOCATION:部室');
            expect(ics).toContain('DESCRIPTION:議題:\\n- 合宿について');
            expect(ics).toContain('END:VEVENT');
            expect(ics).toContain('END:VCALENDAR');
        });

        it('必須項目以外がnullでも動作する', () => {
             const event = {
                title: '練習',
                start_at: '2024-02-01T19:00:00Z',
                end_at: null,
                location: null,
                description: null
            };
            const ics = generateICSContent(event);
            
            expect(ics).toContain('DTSTART:20240201T190000Z');
            expect(ics).toContain('DTEND:20240201T200000Z');
            expect(ics).toContain('SUMMARY:練習');
            expect(ics).toContain('LOCATION:');
            expect(ics).toContain('DESCRIPTION:');
        });
    });
});