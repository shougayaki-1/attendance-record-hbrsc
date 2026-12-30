import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import {
    parseTimeString,
    indexFirstAttendance,
    sortMembersByGradeOrName,
    filterMembersByStatus,
    buildAttendanceCsvRows,
    sanitizeFileName,
} from './attendance-utils';
import { ATTENDANCE_STATUS, TEAM_CATEGORY } from './constants';

describe('出欠ユーティリティ (attendance-utils)', () => {

    describe('parseTimeString', () => {
        it('"HH:mm" を時・分に分解する', () => {
            expect(parseTimeString('09:30')).toEqual({ hours: 9, minutes: 30 });
            expect(parseTimeString('00:00')).toEqual({ hours: 0, minutes: 0 });
            expect(parseTimeString('23:59')).toEqual({ hours: 23, minutes: 59 });
        });

        it('分が欠けていても0にフォールバックする', () => {
            expect(parseTimeString('10')).toEqual({ hours: 10, minutes: 0 });
        });

        it('空文字や不正値でもクラッシュせず0を返す', () => {
            expect(parseTimeString('')).toEqual({ hours: 0, minutes: 0 });
            expect(parseTimeString('aa:bb')).toEqual({ hours: 0, minutes: 0 });
        });

        it('【プロパティテスト】0-23時/0-59分の入力は元の数値に復元される', () => {
            fc.assert(
                fc.property(
                    fc.integer({ min: 0, max: 23 }),
                    fc.integer({ min: 0, max: 59 }),
                    (h, m) => {
                        const str = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
                        expect(parseTimeString(str)).toEqual({ hours: h, minutes: m });
                    }
                )
            );
        });
    });

    describe('indexFirstAttendance', () => {
        it('preserves the first matching row, unknown ids and row identity without mutation', () => {
            const first={member_id:'a', status:'present'};
            const duplicate={member_id:'a', status:'absent'};
            const source=Object.freeze([first,duplicate,{member_id:'b',status:'late'}]);
            const indexed=indexFirstAttendance(source);
            expect(indexed.get('a')).toBe(first);
            expect(indexed.get('missing')).toBeUndefined();
            expect(indexed.size).toBe(2);
            expect(source[1]).toBe(duplicate);
        });
        it('matches the original lookup and filtering for ordinary cohorts 20/80/300', () => {
            for(const size of [20,80,300]) {
                const members = Array.from({length:size},(_,i)=>({id:`member-${i}`,name:`参加者 ${i}`,graduation_year:i%6?2027+i%6:null}));
                const rows = members.filter((_,i)=>i%3!==0).map((m,i)=>({member_id:m.id,status:[ATTENDANCE_STATUS.PRESENT,ATTENDANCE_STATUS.ABSENT,ATTENDANCE_STATUS.LATE][i%3]}));
                const indexed=indexFirstAttendance(rows);
                for(const status of ['all',...Object.values(ATTENDANCE_STATUS)]) {
                    const old=filterMembersByStatus(members,m=>rows.find(a=>a.member_id===m.id)?.status||ATTENDANCE_STATUS.UNDECIDED,status);
                    const next=filterMembersByStatus(members,m=>indexed.get(m.id)?.status||ATTENDANCE_STATUS.UNDECIDED,status);
                    for(const order of ['grade','name'] as const) expect(sortMembersByGradeOrName(next,order)).toEqual(sortMembersByGradeOrName(old,order));
                }
            }
        });
    });

    describe('sortMembersByGradeOrName', () => {
        const members = [
            { name: 'ぶ', graduation_year: 2025 },
            { name: 'あ', graduation_year: null },
            { name: 'か', graduation_year: 2024 },
        ];

        it('学年順（卒業年昇順、未設定は末尾）に並べる', () => {
            const result = sortMembersByGradeOrName(members, 'grade');
            expect(result.map((m) => m.graduation_year)).toEqual([2024, 2025, null]);
        });

        it('名前順（ja）に並べる', () => {
            const result = sortMembersByGradeOrName(members, 'name');
            expect(result.map((m) => m.name)).toEqual(['あ', 'か', 'ぶ']);
        });

        it('元の配列を変更しない（非破壊）', () => {
            const original = [...members];
            sortMembersByGradeOrName(members, 'name');
            expect(members).toEqual(original);
        });
    });

    describe('filterMembersByStatus', () => {
        const members = [
            { id: 'a', status: ATTENDANCE_STATUS.PRESENT },
            { id: 'b', status: ATTENDANCE_STATUS.ABSENT },
            { id: 'c', status: ATTENDANCE_STATUS.PRESENT },
        ];
        const getStatus = (m: { status: string }) => m.status;

        it('"all" は全件返す', () => {
            expect(filterMembersByStatus(members, getStatus, 'all')).toHaveLength(3);
        });

        it('指定ステータスのみ抽出する', () => {
            const result = filterMembersByStatus(members, getStatus, ATTENDANCE_STATUS.PRESENT);
            expect(result.map((m) => m.id)).toEqual(['a', 'c']);
        });

        it('該当なしは空配列', () => {
            expect(filterMembersByStatus(members, getStatus, ATTENDANCE_STATUS.LATE)).toEqual([]);
        });
    });

    describe('buildAttendanceCsvRows', () => {
        const member = {
            name: '山田太郎',
            role: 'general' as string | null,
            graduation_year: 2025,
            groups: [{ name: 'A班' }, { name: 'B班' }],
        };

        it('共通の列構成で行データを生成する', () => {
            const rows = buildAttendanceCsvRows(
                [member],
                () => ({ status: ATTENDANCE_STATUS.PRESENT, note: 'メモ', updated_at: '2024-01-01T00:00:00Z' }),
                { teamCategory: TEAM_CATEGORY.GENERAL, gradeConfig: [], fMonth: 4, fDay: 1 }
            );
            expect(rows[0]).toMatchObject({
                '名前': '山田太郎',
                '属性': '一般',
                'グループ': 'A班, B班',
                '出欠': '出席',
                '備考': 'メモ',
            });
        });

        it('出欠データが無いメンバーは未回答・空欄になる', () => {
            const rows = buildAttendanceCsvRows(
                [member],
                () => undefined,
                { teamCategory: TEAM_CATEGORY.GENERAL, gradeConfig: [], fMonth: 4, fDay: 1 }
            );
            expect(rows[0]).toMatchObject({ '出欠': '未回答', '備考': '', '更新日時': '' });
        });

        it('school かつ general 以外のロールはスタッフ属性になる', () => {
            const rows = buildAttendanceCsvRows(
                [{ ...member, role: 'coach' }],
                () => undefined,
                { teamCategory: TEAM_CATEGORY.SCHOOL, gradeConfig: [], fMonth: 4, fDay: 1 }
            );
            expect(rows[0]?.['属性']).toBe('スタッフ');
        });
    });

    describe('sanitizeFileName', () => {
        it('ファイル名に使えない文字を _ に置換する', () => {
            expect(sanitizeFileName('a/b:c*d?e"f<g>h|i\\j')).toBe('a_b_c_d_e_f_g_h_i_j');
        });

        it('通常の文字列はそのまま返す', () => {
            expect(sanitizeFileName('練習試合 2024')).toBe('練習試合 2024');
        });
    });
});
