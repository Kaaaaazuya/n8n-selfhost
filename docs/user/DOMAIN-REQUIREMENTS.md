# ドメイン要件とセットアップガイド

## 📋 メール機能使用時のドメイン要件

### 必須条件
- **独自ドメイン**: メール受信機能には独自ドメインが必要
- **DNS管理権限**: MXレコード、TXTレコード設定権限
- **Route 53推奨**: AWS Route 53での管理を強く推奨

### 対応ドメインプロバイダー
- ✅ **Route 53**: 完全対応、自動設定可能
- ✅ **お名前.com**: 手動DNS設定必要
- ✅ **ムームードメイン**: 手動DNS設定必要
- ✅ **その他プロバイダー**: MX/TXTレコード設定可能なら対応

## 🚀 ドメイン取得・設定手順

### Route 53でドメイン取得（推奨）
```bash
# 1. ドメイン検索・取得
aws route53domains check-domain-availability --domain-name example.com

# 2. ドメイン登録
aws route53domains register-domain \
  --domain-name example.com \
  --duration-in-years 1 \
  --admin-contact file://contact.json \
  --registrant-contact file://contact.json \
  --tech-contact file://contact.json
```

### 既存ドメインをRoute 53に移管
```bash
# 1. ホストゾーン作成
aws route53 create-hosted-zone --name example.com --caller-reference $(date +%s)

# 2. ネームサーバー確認
aws route53 list-hosted-zones-by-name --dns-name example.com

# 3. ドメインプロバイダーでネームサーバー変更
# （Route 53のネームサーバーに変更）
```

## 🔧 DNS設定要件

### 必要なDNSレコード
| レコード | 用途 | 値 | 必須 |
|---------|------|-----|------|
| MX | メール受信 | `10 inbound-smtp.ap-northeast-1.amazonaws.com` | ✅ |
| TXT | ドメイン検証 | SESが提供する検証トークン | ✅ |
| CNAME | DKIM認証 | SESが提供するDKIMレコード（3個） | 推奨 |

### Route 53での自動設定
```bash
# n8nデプロイ時に自動設定される項目：
# - SESドメイン検証
# - DKIM設定
# - 受信ルール設定

# 手動設定が必要な項目：
# - MXレコード（デプロイ後に出力される値を設定）
```

### 他プロバイダーでの手動設定
```bash
# 1. MXレコード追加
Type: MX
Name: @（またはドメイン名）
Value: 10 inbound-smtp.ap-northeast-1.amazonaws.com
TTL: 300

# 2. TXTレコード追加（SES検証用）
Type: TXT
Name: @
Value: "amazonses:verification-token-here"
TTL: 300

# 3. DKIM CNAMEレコード追加（3個）
Type: CNAME
Name: dkim1._domainkey
Value: dkim1.hash.dkim.amazonses.com
TTL: 300
```

## 🧪 ドメイン設定確認

### DNS伝播確認
```bash
# MXレコード確認
dig MX example.com

# TXTレコード確認
dig TXT example.com

# DKIM確認
dig CNAME dkim1._domainkey.example.com
```

### SES検証状態確認
```bash
# ドメイン検証状態
aws ses get-identity-verification-attributes --region ap-northeast-1 --identities example.com

# DKIM状態
aws ses get-identity-dkim-attributes --region ap-northeast-1 --identities example.com
```

## 💰 コスト考慮事項

### Route 53使用時
- **ホストゾーン**: $0.50/月
- **DNS クエリ**: $0.40/100万クエリ
- **ドメイン登録**: ドメインにより異なる（.com: $12/年）

### 他プロバイダー使用時
- **ドメイン登録費**: プロバイダーにより異なる
- **DNS管理費**: 多くの場合無料
- **Route 53**: ホストゾーン費用なし

## 🚨 よくある問題と解決策

### DNS伝播が遅い
```bash
# TTL値を短く設定（300秒推奨）
# 最大48時間待機が必要な場合あり

# 伝播状況確認
nslookup -type=MX example.com 8.8.8.8
```

### SES検証が失敗する
```bash
# TXTレコードの値を再確認
aws ses get-identity-verification-attributes --region ap-northeast-1 --identities example.com

# レコード再設定後、検証再実行
aws ses verify-domain-identity --region ap-northeast-1 --domain example.com
```

### メールが受信されない
```bash
# MXレコード確認
dig MX example.com

# SES受信ルール確認
aws ses describe-receipt-rule-set --region ap-northeast-1 --rule-set-name n8n-email-rules

# S3バケット権限確認
aws s3api get-bucket-policy --bucket your-domain-n8n-emails
```

## 📚 参考リンク

- [AWS SES Developer Guide](https://docs.aws.amazon.com/ses/)
- [Route 53 Developer Guide](https://docs.aws.amazon.com/route53/)
- [DNS設定ガイド](../deployment/EMAIL-SETUP-V2.md)
- [SSM Parameter Store設定](../deployment/SSM-SETUP.md)

## 🔄 ドメイン変更時の手順

### 新しいドメインへの移行
```bash
# 1. 新ドメインをSSMに登録
cd cdk
./scripts/setup-domain.sh -d new-domain.com

# 2. スタック更新
npm run deploy:email

# 3. DNS設定
# 新ドメインにMXレコード等を設定

# 4. 旧ドメインのクリーンアップ
# 旧ドメインのSES設定削除（必要に応じて）
```

### 一時的なドメイン変更
```bash
# SSM Parameter更新のみ
aws ssm put-parameter \
  --name "/n8n/domain-name" \
  --value "new-domain.com" \
  --type "String" \
  --overwrite \
  --region "ap-northeast-1"

# スタック再デプロイ
npm run deploy:email
```