import { describe, it, expect, vi, beforeEach } from 'vitest';
import { generateInvitationPdf } from './pdf-generator';

const { mockJsPDFInstance } = vi.hoisted(() => {
    const instance = {
        internal: { pageSize: { getWidth: () => 210, getHeight: () => 297 } },
        addPage: vi.fn(),
        setFillColor: vi.fn(),
        rect: vi.fn(),
        setTextColor: vi.fn(),
        setFontSize: vi.fn(),
        text: vi.fn(),
        setDrawColor: vi.fn(),
        setLineWidth: vi.fn(),
        line: vi.fn(),
        roundedRect: vi.fn(),
        addImage: vi.fn(),
        setFont: vi.fn(),
        existsFileInVFS: vi.fn().mockReturnValue(false),
        addFileToVFS: vi.fn(),
        addFont: vi.fn(),
        splitTextToSize: vi.fn((text) => text),
        output: vi.fn(),
        save: vi.fn(),
    };
    return { mockJsPDFInstance: instance };
});

vi.mock('jspdf', () => {
    return {
        default: class MockJsPDF {
            constructor() { return mockJsPDFInstance; }
        }
    };
});

vi.mock('qrcode', () => ({
    default: {
        toDataURL: vi.fn().mockResolvedValue('data:image/png;base64,...'),
    },
}));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockFetch = vi.fn() as any;
global.fetch = mockFetch;

describe('pdf-generator', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockFetch.mockResolvedValue({
            ok: true,
            arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)),
        });
    });

    it('通常生成', async () => {
        const invitations = [{
            teamName: 'Team A', memberName: 'User 1', code: '123456', pin: '1234', url: 'http://example.com'
        }];
        await generateInvitationPdf(invitations);
        expect(mockJsPDFInstance.text).toHaveBeenCalled();
    });

    it('複数ページ生成', async () => {
        const invitations = [
            { teamName: 'A', memberName: '1', code: '1', pin: '1', url: '1' },
            { teamName: 'A', memberName: '2', code: '2', pin: '2', url: '2' },
        ];
        await generateInvitationPdf(invitations);
        expect(mockJsPDFInstance.addPage).toHaveBeenCalled();
    });

    it('フォント読み込み失敗時', async () => {
        mockFetch.mockResolvedValueOnce({ ok: false });
        const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        const invitations = [{ teamName: 'A', memberName: '1', code: '1', pin: '1', url: '1' }];
        await generateInvitationPdf(invitations);
        expect(mockJsPDFInstance.addFileToVFS).not.toHaveBeenCalled();
        consoleSpy.mockRestore();
    });

    it('フォント登録済み', async () => {
        mockJsPDFInstance.existsFileInVFS.mockReturnValueOnce(true);
        const invitations = [{ teamName: 'A', memberName: '1', code: '1', pin: '1', url: '1' }];
        await generateInvitationPdf(invitations);
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it('不正データ混入時 (undefinedスキップ)', async () => {
        const invitations = [
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            undefined as any,
            { teamName: 'A', memberName: '1', code: '1', pin: '1', url: '1' },
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            undefined as any,
            { teamName: 'B', memberName: '2', code: '2', pin: '2', url: '2' },
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            undefined as any,
        ];
        await generateInvitationPdf(invitations);
        // 有効なのは2件なので、addPageは1回呼ばれる
        expect(mockJsPDFInstance.addPage).toHaveBeenCalledTimes(1);
    });

    it('Node.js環境', async () => {
        vi.stubGlobal('window', undefined);
        const invitations = [{ teamName: 'A', memberName: '1', code: '1', pin: '1', url: '1' }];
        await generateInvitationPdf(invitations);
        expect(global.fetch).toHaveBeenCalled();
    });

    it('ブラウザ環境 (btoa)', async () => {
        const mockBtoa = vi.fn((str) => `base64-${str}`);
        vi.stubGlobal('window', { btoa: mockBtoa });
        const invitations = [{ teamName: 'A', memberName: '1', code: '1', pin: '1', url: '1' }];
        await generateInvitationPdf(invitations);
        expect(mockBtoa).toHaveBeenCalled();
    });

    // ★追加: QR生成エラー
    it('QR生成エラー (console.error)', async () => {
        // qrcodeモジュールのmockを変更してエラーを投げる
        const qrcode = await import("qrcode");
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const originalToDataURL = qrcode.default.toDataURL;
        
        // エラーを投げるように変更
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (qrcode.default.toDataURL as any) = vi.fn().mockRejectedValue(new Error('QR Fail'));

        const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        const invitations = [{ teamName: 'A', memberName: '1', code: '1', pin: '1', url: '1' }];
        
        await generateInvitationPdf(invitations);
        
        expect(consoleSpy).toHaveBeenCalledWith(expect.any(Error));
        consoleSpy.mockRestore();

        // 戻す
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (qrcode.default.toDataURL as any) = originalToDataURL;
    });
});