import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';

// .env.local を読み込む
dotenv.config({ path: '.env.local' });

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error('Error: .env.local に NEXT_PUBLIC_SUPABASE_URL と SUPABASE_SERVICE_ROLE_KEY が必要です。');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

const DEFAULT_PASSWORD = 'password123';
const TEAM_NAME = 'HBRSC デバッグチーム';

// 学年計算ロジック (現在日付基準)
const getGradYear = (gradeOffset: number) => {
  const now = new Date();
  const currentYear = now.getMonth() + 1 < 4 ? now.getFullYear() - 1 : now.getFullYear();
  return currentYear + gradeOffset;
};

// ユーザー作成ヘルパー
async function ensureUser(email: string, name: string) {
  // 既存チェック
  const { data: { users } } = await supabase.auth.admin.listUsers();
  const exist = users.find(u => u.email === email);

  if (exist) {
    console.log(`User exists: ${email} (${exist.id})`);
    // プロフィール更新
    await supabase.from('profiles').upsert({
      id: exist.id,
      email: email,
      name: name
    });
    return exist.id;
  }

  // 新規作成
  const { data: newUser, error } = await supabase.auth.admin.createUser({
    email,
    password: DEFAULT_PASSWORD,
    email_confirm: true,
    user_metadata: { name }
  });

  if (error) {
    console.error(`Failed to create user ${email}:`, error.message);
    throw error;
  }
  
  console.log(`Created user: ${email}`);
  // トリガーでprofileが作られるのを待つか、明示的に作成
  await new Promise(r => setTimeout(r, 1000));
  await supabase.from('profiles').upsert({
    id: newUser.user.id,
    email: email,
    name: name
  });

  return newUser.user.id;
}

async function main() {
  console.log('🌱 Seeding Start...');

  // 1. ユーザー作成 (Admin 1-9)
  const userIds: Record<string, string> = {};
  for (let i = 1; i <= 9; i++) {
    const email = `testadmin${i}@hbrsc.org`;
    const name = `Test User ${i}`;
    userIds[`admin${i}`] = await ensureUser(email, name);
  }

  // 2. チーム作成 (Owner: Admin1)
  console.log('🏢 Creating Team...');
  const { data: team, error: teamError } = await supabase
    .from('teams')
    .insert({
      name: TEAM_NAME,
      category: 'school',
      owner_id: userIds['admin1'],
      fiscal_year_start_month: 4,
      fiscal_year_start_day: 1,
      base_graduation_age: 12, // 小6基準
      // 学年設定 (小1〜中3)
      grade_config: [
        { label: "中3", offset: -3 }, { label: "中2", offset: -2 }, { label: "中1", offset: -1 },
        { label: "小6", offset: 0 }, { label: "小5", offset: 1 }, { label: "小4", offset: 2 },
        { label: "小3", offset: 3 }, { label: "小2", offset: 4 }, { label: "小1", offset: 5 },
      ]
    })
    .select()
    .single();

  if (teamError) throw teamError;
  const teamId = team.id;
  console.log(`Team created: ${teamId}`);

  // 3. グループ作成
  console.log('📂 Creating Groups...');
  // 型定義を明示して id に string が入ることを許可する
  const groups: { name: string; id: string | null }[] = [
    { name: "選手", id: null },
    { name: "スタッフ", id: null },
    { name: "高学年 (小4-6)", id: null },
    { name: "低学年 (小1-3)", id: null },
    { name: "ジュニアユース (中学生)", id: null },
  ];

  for (const g of groups) {
    const { data } = await supabase.from('groups').insert({ team_id: teamId, name: g.name }).select().single();
    if (data) {
        g.id = data.id;
    }
  }
  
  // string としてキャストして型エラーを回避
  const playerGroupId = groups.find(g => g.name === "選手")!.id as string;
  const staffGroupId = groups.find(g => g.name === "スタッフ")!.id as string;

  // 4. 権限設定 (Team Admins)
  console.log('🛡 Setting Roles...');
  const roles = [
    { user: 'admin2', role: 'admin' },
    { user: 'admin3', role: 'manager' },
    { user: 'admin4', role: 'coach' },
  ];
  for (const r of roles) {
    await supabase.from('team_admins').upsert({
      team_id: teamId,
      user_id: userIds[r.user],
      role: r.role
    });
  }

  // 5. 家族とメンバーの作成
  console.log('👨‍👩‍👧‍👦 Creating Families & Members...');

  // Helper: 家族作成
  async function createFamily(ownerKey: string, name: string, additionalEmails: string[] = []) {
    const { data: family } = await supabase.from('families').insert({
      name,
      owner_id: userIds[ownerKey],
      additional_emails: additionalEmails
    }).select().single();
    
    // Family User Link
    await supabase.from('family_users').insert({ family_id: family.id, user_id: userIds[ownerKey] });
    return family.id;
  }

  // Helper: メンバー作成
  async function createMember(name: string, familyId: string | null, gradOffset: number, groupIds: string[] = []) {
    const { data: member } = await supabase.from('members').insert({
      team_id: teamId,
      family_id: familyId,
      name: name,
      birth_month: 4,
      graduation_year: getGradYear(gradOffset), // 0=小6
      claim_code: familyId ? null : 'ABC123', // 未連携用
      status: 'active'
    }).select().single();

    // グループ紐付け
    for (const gid of groupIds) {
      await supabase.from('group_members').insert({ group_id: gid, member_id: member.id });
    }
    return member.id;
  }

  // --- Case 1: Owner (Admin1) - シングルペアレント ---
  const fam1 = await createFamily('admin1', 'Owner Family');
  await createMember('オーナー長男 (小6)', fam1, 0, [playerGroupId]);
  await createMember('オーナー次男 (小2)', fam1, 4, [playerGroupId]);

  // --- Case 2: Admin (Admin2) - 中学生 ---
  const fam2 = await createFamily('admin2', 'Admin Family');
  await createMember('アドミン息子 (中2)', fam2, -2, [playerGroupId]);

  // --- Case 3: Manager (Admin3) - マネージャー兼親 ---
  const fam3 = await createFamily('admin3', 'Manager Family');
  await createMember('マネージャー娘 (小4)', fam3, 2, [playerGroupId]);

  // --- Case 4: Coach (Admin4) - 子供なしスタッフ ---
  // メンバーとして登録するが、家族IDはNULLでも良いし、自分専用の家族でも良い
  // ここでは「スタッフ」としてメンバー登録
  await supabase.from('members').insert({
    team_id: teamId,
    name: '熱血コーチ',
    birth_month: 1,
    role: 'coach',
    family_id: (await createFamily('admin4', 'Coach Self')).id // 自分自身と紐付け
  });
  // グループ所属 (スタッフグループ)
  const { data: coachMember } = await supabase.from('members').select('id').eq('name', '熱血コーチ').single();
  if (coachMember) {
      await supabase.from('group_members').insert({ group_id: staffGroupId, member_id: coachMember.id });
  }

  // --- Case 5: Shared Family (Admin5 & Admin6) - 夫婦共有 ---
  const fam5 = await createFamily('admin5', 'Shared Family');
  // Admin6 (夫) を同じ家族に追加
  await supabase.from('family_users').insert({ family_id: fam5, user_id: userIds['admin6'] });
  
  await createMember('共有 太郎 (小5)', fam5, 1, [playerGroupId]);
  await createMember('共有 次郎 (小3)', fam5, 3, [playerGroupId]);

  // --- Case 6: Hybrid Family (Admin7 & Admin9[Email]) ---
  // Admin9はアカウントを作らず、メール通知先として登録される
  const email9 = `testadmin9@hbrsc.org`;
  const fam7 = await createFamily('admin7', 'Hybrid Family', [email9]);
  await createMember('ハイブリッド 花子 (小1)', fam7, 5, [playerGroupId]);

  // --- Case 7: Unclaimed (Admin8用) ---
  // 家族を作らず、メンバーだけ作る
  await supabase.from('members').insert({
    team_id: teamId,
    name: '未連携 迷子 (小6)',
    birth_month: 4,
    graduation_year: getGradYear(0),
    claim_code: 'CODE08', // Admin8が入力するコード
    status: 'active'
  });
  // Note: PINはDB上でランダム生成されるか、またはmember_invitationsが必要ですが
  // 簡易的に claim_member 関数が動くように設定。
  // 現行ロジックでは member_invitations テーブル経由が主流なので、そちらも作る
  const { data: unclaimedMember } = await supabase.from('members').select('id').eq('name', '未連携 迷子 (小6)').single();
  if (unclaimedMember) {
     await supabase.from('member_invitations').insert({
         token: 'token-for-admin8',
         team_id: teamId,
         target_member_ids: [unclaimedMember.id],
         code: 'CODE08',
         pin: '1234',
         expires_at: new Date(Date.now() + 86400000 * 30).toISOString() // 30日後
     });
  }

  // 6. イベント作成 (データ確認用)
  console.log('📅 Creating Events...');
  const eventData = {
    team_id: teamId,
    title: '週末合同練習',
    event_type: '練習',
    start_at: new Date(Date.now() + 86400000 * 2).toISOString(), // 2日後
    location: '市民グラウンド',
    description: '全員参加です。お弁当持参。',
  };
  await supabase.from('events').insert(eventData);

  console.log('✅ Seed Complete!');
  console.log('-----------------------------------');
  console.log(`Team ID: ${teamId}`);
  console.log('Password for all users: ' + DEFAULT_PASSWORD);
  console.log('Unclaimed Member Code for Admin8: CODE08 / PIN: 1234');
  console.log('-----------------------------------');
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});