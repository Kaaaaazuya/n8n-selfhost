# メールアドレス設定ガイド

## 📧 メールアドレス仕様

### デフォルト設定
- **形式**: `tech@your-domain.com`
- **固定プレフィックス**: `tech`
- **ドメイン**: SSM Parameter Storeから取得

### 設定例
```bash
# ドメイン: example.com の場合
# メールアドレス: tech@example.com

# ドメイン: mycompany.org の場合  
# メールアドレス: tech@mycompany.org
```

## 🚀 セットアップ手順

### 1. ドメイン設定
```bash
cd cdk
./scripts/setup-domain.sh -d your-domain.com
```

### 2. デプロイ確認
```bash
npm run deploy:email
```

### 3. 出力確認
デプロイ後、以下の出力でメールアドレスを確認：
```
EmailAddress = tech@your-domain.com
```

## 🔧 DNS設定

### 必要なレコード
```bash
# MXレコード（メール受信用）
Type: MX
Name: your-domain.com
Value: 10 inbound-smtp.ap-northeast-1.amazonaws.com
TTL: 300

# TXTレコード（ドメイン検証用）
Type: TXT  
Name: your-domain.com
Value: "amazonses:verification-token"
TTL: 300
```

## 🧪 テスト方法

### 1. テストメール送信
```bash
# 外部メールサービスから送信
echo "Test message" | mail -s "Test Subject" tech@your-domain.com

# または Gmail、Outlook等から手動送信
```

### 2. 受信確認
```bash
# S3バケットでメール確認
aws s3 ls s3://your-domain-n8n-emails/emails/ --recursive

# 最新メール表示
aws s3 cp s3://your-domain-n8n-emails/emails/$(aws s3 ls s3://your-domain-n8n-emails/emails/ --recursive | tail -1 | awk '{print $4}') -
```

### 3. n8nワークフロー確認
1. n8nにログイン: `http://<EC2-IP>`
2. S3 Triggerノード設定確認
3. ワークフロー実行ログ確認

## 📊 メール処理フロー

```
外部送信者 → tech@your-domain.com → SES → S3 → n8n S3 Trigger → ワークフロー
```

### 処理詳細
1. **受信**: SESが`tech@your-domain.com`宛メールを受信
2. **保存**: S3バケットにMIME形式で保存
3. **検知**: n8n S3 Triggerが新ファイルを検知（30秒間隔）
4. **処理**: n8nワークフローが実行される

## 🔒 セキュリティ考慮事項

### スパム対策
- SES標準のスパムフィルタリング有効
- 必要に応じて追加フィルタリングルール設定可能

### アクセス制御
- S3バケットはプライベート設定
- n8nのみがメールにアクセス可能
- IAM最小権限の原則

## 🚨 トラブルシューティング

### メールが受信されない
```bash
# 1. DNS設定確認
dig MX your-domain.com
dig TXT your-domain.com

# 2. SES設定確認
aws ses get-identity-verification-attributes --region ap-northeast-1 --identities your-domain.com

# 3. 受信ルール確認
aws ses describe-receipt-rule-set --region ap-northeast-1 --rule-set-name n8n-email-rules
```

### S3にメールが保存されない
```bash
# バケットポリシー確認
aws s3api get-bucket-policy --bucket your-domain-n8n-emails

# SES権限確認
aws iam get-role-policy --role-name ses-receipt-role --policy-name ses-s3-policy
```

### n8nでメールが処理されない
```bash
# S3 Trigger設定確認
# - Bucket: your-domain-n8n-emails
# - Prefix: emails/
# - Poll Interval: 30秒

# ワークフロー実行ログ確認
# n8n管理画面 → Executions → 最新実行ログ
```

## 📝 カスタマイズ

### 他のメールアドレスを使用したい場合
現在の実装では`tech@`固定ですが、以下の方法で変更可能：

#### 1. コード修正（開発者向け）
```typescript
// cdk/lib/n8n-stack.ts
const emailAddress = domainName ? `support@${domainName}` : undefined;
```

#### 2. 複数アドレス対応（将来拡張）
```typescript
// 複数のメールアドレスを受信する場合
recipients: [`tech@${domainName}`, `support@${domainName}`]
```

## 📚 関連ドキュメント

- [SSM Parameter Store設定](SSM-SETUP.md)
- [メール受信セットアップ](EMAIL-SETUP-V2.md)
- [ドメイン要件](../user/DOMAIN-REQUIREMENTS.md)
- [アーキテクチャ詳細](../architecture/EMAIL-ARCHITECTURE.md)