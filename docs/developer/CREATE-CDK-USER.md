# CDKデプロイ用IAMユーザー作成手順

## 1. IAMユーザー作成

### マネジメントコンソールで作成

1. **IAM** > **Users** > **Create user**
2. **User name**: `n8n-cdk-deploy`
3. **Access type**: ✅ Programmatic access
4. **Next: Permissions**

## 2. カスタムポリシー作成

1. **IAM** > **Policies** > **Create policy**
2. **JSON**タブを選択
3. `CDK-IAM-POLICY.json`の内容をコピー&ペースト
4. **Policy name**: `N8nCDKDeployPolicy`
5. **Create policy**

## 3. ユーザーにポリシーをアタッチ

1. 作成したユーザー`n8n-cdk-deploy`を選択
2. **Permissions** > **Add permissions** > **Attach policies directly**
3. `N8nCDKDeployPolicy`を選択
4. **Add permissions**

## 4. アクセスキー作成

1. ユーザー詳細画面で**Security credentials**タブ
2. **Create access key**
3. **Use case**: Command Line Interface (CLI)
4. **Create access key**
5. **Access key ID**と**Secret access key**をコピー

## 5. ローカル設定

### 方法1: AWS CLI設定
```bash
aws configure --profile n8n-cdk
AWS Access Key ID: <コピーしたAccess Key ID>
AWS Secret Access Key: <コピーしたSecret Access Key>
Default region name: ap-northeast-1
Default output format: json
```

### 方法2: 環境変数
```bash
export AWS_ACCESS_KEY_ID=<Access Key ID>
export AWS_SECRET_ACCESS_KEY=<Secret Access Key>
export AWS_DEFAULT_REGION=ap-northeast-1
export CDK_DEFAULT_ACCOUNT=<Your Account ID>
```

### 方法3: ~/.aws/credentials
```ini
[n8n-cdk]
aws_access_key_id = <Access Key ID>
aws_secret_access_key = <Secret Access Key>
region = ap-northeast-1
```

## 6. 設定確認

```bash
# プロファイル使用の場合
aws sts get-caller-identity --profile n8n-cdk

# 環境変数使用の場合
aws sts get-caller-identity

# 期待される出力
{
    "UserId": "USERID",
    "Account": "123456789012",
    "Arn": "arn:aws:iam::123456789012:user/n8n-cdk-deploy"
}
```

## 7. CDK Bootstrap

```bash
# プロファイル使用の場合
npx cdk bootstrap --profile n8n-cdk

# 環境変数使用の場合
npx cdk bootstrap
```

## 8. デプロイ実行

```bash
cd cdk
npm install
npm run build
npm test

# プロファイル使用の場合
npx cdk deploy --profile n8n-cdk

# 環境変数使用の場合
npx cdk deploy
```

## セキュリティ注意事項

1. **アクセスキーの安全な保管**
2. **定期的なローテーション**（90日推奨）
3. **不要時の削除**
4. **MFA有効化**（推奨）
5. **最小権限の原則**

## トラブルシューティング

### 権限不足エラー
```
AccessDenied: User is not authorized to perform: xxx
```
→ ポリシーに必要な権限を追加

### Bootstrap失敗
```
Need to perform AWS CDK bootstrap
```
→ `npx cdk bootstrap`を実行

### リージョンエラー
```
Region not specified
```
→ `AWS_DEFAULT_REGION`環境変数またはプロファイル設定を確認