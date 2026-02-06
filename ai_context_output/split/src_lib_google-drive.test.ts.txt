import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { uploadToDrive, deleteFromDrive } from './google-drive';

const { mockGetClient, mockDriveCreate, mockDriveDelete, mockPermissionsCreate } = vi.hoisted(() => {
    return {
        mockGetClient: vi.fn(),
        mockDriveCreate: vi.fn(),
        mockDriveDelete: vi.fn(),
        mockPermissionsCreate: vi.fn(),
    };
});

vi.mock('googleapis', () => {
    return {
        google: {
            auth: {
                GoogleAuth: class MockGoogleAuth {
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars
                    constructor(_options: any) {
                    }
                    getClient = mockGetClient;
                },
            },
            drive: vi.fn(() => ({
                files: { create: mockDriveCreate, delete: mockDriveDelete },
                permissions: { create: mockPermissionsCreate }
            })),
        },
    };
});

describe('google-drive', () => {
    const originalEnv = process.env;
    
    beforeEach(() => {
        vi.clearAllMocks();
        process.env = { 
            ...originalEnv, 
            GOOGLE_CLIENT_EMAIL: 'test@example.com', 
            GOOGLE_PRIVATE_KEY: 'key', 
            GOOGLE_DRIVE_FOLDER_ID: 'folder' 
        };
    });

    afterEach(() => {
        process.env = originalEnv;
    });

    describe('uploadToDrive', () => {
        it('正常アップロード', async () => {
            const mockFile = { name: 't.png', arrayBuffer: async () => new ArrayBuffer(8) } as File;
            mockDriveCreate.mockResolvedValue({
                data: { id: 'f1', name: 't.png', webViewLink: 'l', webContentLink: 'c', mimeType: 'i' }
            });
            await uploadToDrive(mockFile);
            expect(mockDriveCreate).toHaveBeenCalled();
            expect(mockPermissionsCreate).toHaveBeenCalled();
        });

        it('ID返却なし', async () => {
            const mockFile = { name: 't.png', arrayBuffer: async () => new ArrayBuffer(8) } as File;
            mockDriveCreate.mockResolvedValue({ data: { name: 't.png' } });
            const result = await uploadToDrive(mockFile);
            expect(mockPermissionsCreate).not.toHaveBeenCalled();
            expect(result?.id).toBeUndefined();
        });

        // ★追加: 環境変数のデフォルトフォールバック
        it('FOLDER_ID環境変数がなく、引数も省略された場合 (空文字フォールバック)', async () => {
            delete process.env.GOOGLE_DRIVE_FOLDER_ID;
            const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
            // folderId引数なし -> デフォルト引数 process.env.GOOGLE_DRIVE_FOLDER_ID || "" -> ""
            // uploadToDrive内で if (!drive || !folderId) throw ...
            await expect(uploadToDrive({} as File)).rejects.toThrow("Google Drive configuration is missing");
            spy.mockRestore();
        });

        it('環境変数不足', async () => {
            process.env.GOOGLE_CLIENT_EMAIL = '';
            const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
            await expect(uploadToDrive({} as File)).rejects.toThrow();
            spy.mockRestore();
        });

        it('Impersonate設定あり', async () => {
            process.env.GOOGLE_IMPERSONATE_EMAIL = 'admin@ex.com';
            const mockFile = { name: 't.png', arrayBuffer: async () => new ArrayBuffer(8) } as File;
            mockDriveCreate.mockResolvedValue({ data: { id: 'f1' } });
            await uploadToDrive(mockFile);
            expect(mockDriveCreate).toHaveBeenCalled();
        });

        // ★分岐網羅: 空文字
        it('Impersonate空文字', async () => {
            process.env.GOOGLE_IMPERSONATE_EMAIL = '   ';
            const mockFile = { name: 't.png', arrayBuffer: async () => new ArrayBuffer(8) } as File;
            mockDriveCreate.mockResolvedValue({ data: { id: 'f1' } });
            await uploadToDrive(mockFile);
            expect(mockDriveCreate).toHaveBeenCalled();
        });

        // ★分岐網羅: undefined
        it('Impersonate未定義', async () => {
            delete process.env.GOOGLE_IMPERSONATE_EMAIL;
            const mockFile = { name: 't.png', arrayBuffer: async () => new ArrayBuffer(8) } as File;
            mockDriveCreate.mockResolvedValue({ data: { id: 'f1' } });
            await uploadToDrive(mockFile);
            expect(mockDriveCreate).toHaveBeenCalled();
        });

        it('unauthorized_clientエラー', async () => {
            const mockFile = { name: 't.png', arrayBuffer: async () => new ArrayBuffer(8) } as File;
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const error: any = new Error('API Error');
            error.response = { data: { error: 'unauthorized_client' } };
            mockDriveCreate.mockRejectedValue(error);
            const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
            await expect(uploadToDrive(mockFile)).rejects.toThrow();
            expect(spy).toHaveBeenCalledWith(expect.stringContaining("Hint: 'unauthorized_client'"));
            spy.mockRestore();
        });

        it('その他のAPIエラー', async () => {
            const mockFile = { name: 't.png', arrayBuffer: async () => new ArrayBuffer(8) } as File;
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const error: any = new Error('API Error');
            error.response = { data: { error: 'bad_request' } };
            mockDriveCreate.mockRejectedValue(error);
            const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
            await expect(uploadToDrive(mockFile)).rejects.toThrow();
            expect(spy).not.toHaveBeenCalledWith(expect.stringContaining("Hint: 'unauthorized_client'"));
            spy.mockRestore();
        });
        
        it('レスポンスなしエラー', async () => {
            const mockFile = { name: 't.png', arrayBuffer: async () => new ArrayBuffer(8) } as File;
            const error = new Error('Net Error');
            mockDriveCreate.mockRejectedValue(error);
            const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
            await expect(uploadToDrive(mockFile)).rejects.toThrow();
            expect(spy).not.toHaveBeenCalledWith(expect.stringContaining("Drive API Response Data"));
            spy.mockRestore();
        });
    });

    describe('deleteFromDrive', () => {
        it('削除成功', async () => {
            mockDriveDelete.mockResolvedValue({});
            expect(await deleteFromDrive('f1')).toBe(true);
        });
        it('削除失敗', async () => {
            const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
            mockDriveDelete.mockRejectedValue(new Error('fail'));
            expect(await deleteFromDrive('f1')).toBe(false);
            spy.mockRestore();
        });
        it('認証失敗', async () => {
            process.env.GOOGLE_CLIENT_EMAIL = '';
            const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
            expect(await deleteFromDrive('f1')).toBe(false);
            spy.mockRestore();
        });
    });
});