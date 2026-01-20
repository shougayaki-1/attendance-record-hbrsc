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

async function main() {
  console.log('🧹 Cleanup Start...');

  // 1. 削除対象ユーザーの特定
  // メールアドレスが "testadmin" で始まり "@hbrsc.org" で終わるユーザーを検索
  const { data: { users }, error: listError } = await supabase.auth.admin.listUsers({ perPage: 1000 });
  
  if (listError) throw listError;

  const targetUsers = users.filter(u => u.email?.startsWith('testadmin') && u.email?.endsWith('@hbrsc.org'));
  
  if (targetUsers.length === 0) {
    console.log('削除対象のテストユーザーが見つかりませんでした。');
    return;
  }

  const targetUserIds = targetUsers.map(u => u.id);
  console.log(`Found ${targetUserIds.length} test users to delete.`);
  targetUsers.forEach(u => console.log(` - ${u.email}`));

  // 2. チームの削除
  // テストユーザーがオーナーのチームを削除（CASCADE設定により、配下のイベント・メンバー等は自動削除）
  console.log('\n🗑️  Deleting Teams...');
  const { error: teamError } = await supabase
    .from('teams')
    .delete()
    .in('owner_id', targetUserIds);

  if (teamError) {
    console.error('Failed to delete teams:', teamError);
  } else {
    console.log('Teams deleted.');
  }

  // 3. 家族の削除
  // テストユーザーがオーナーの家族グループを削除
  console.log('🗑️  Deleting Families...');
  const { error: familyError } = await supabase
    .from('families')
    .delete()
    .in('owner_id', targetUserIds);

  if (familyError) {
    console.error('Failed to delete families:', familyError);
  } else {
    console.log('Families deleted.');
  }

  // 4. ユーザーの削除
  // 依存関係（チーム・家族）が消えたので、ユーザー本体を削除可能
  console.log('🗑️  Deleting Users...');
  for (const user of targetUsers) {
    const { error } = await supabase.auth.admin.deleteUser(user.id);
    if (error) {
      console.error(`Failed to delete user ${user.email}:`, error.message);
    } else {
      console.log(`Deleted user: ${user.email}`);
    }
  }

  console.log('\n✅ Cleanup Complete!');
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});