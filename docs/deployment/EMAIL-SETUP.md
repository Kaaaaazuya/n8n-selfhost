# SES + S3 メール受信システム セットアップガイド

## 📋 前提条件

- ドメイン取得済み
- AWS CLI設定済み
- Route 53でドメイン管理（推奨）

## 🚀 セットアップ手順

### Phase 1: ドメイン・DNS設定

#### 1.1 Route 53ホストゾーン確認
```bash
# ドメインのホストゾーンID確認
aws route53 list-hosted-zones-by-name --dns-name your-domain.com
```

#### 1.2 SESドメイン検証準備
```bash
# us-east-1リージョンでSES Identity作成
aws ses put-identity --region us-east-1 --identity your-domain.com
```

### Phase 2: SES設定

#### 2.1 ドメイン検証
```bash
# 検証用TXTレコード取得
aws ses get-identity-verification-attributes --region us-east-1 --identities your-domain.com

# DKIM設定有効化
aws ses put-identity-dkim-attributes --region us-east-1 --identity your-domain.com --dkim-enabled
```

#### 2.2 MXレコード設定
Route 53に以下のレコードを追加：
```
Type: MX
Name: your-domain.com
Value: 10 inbound-smtp.us-east-1.amazonaws.com
TTL: 300
```

#### 2.3 受信ルールセット作成
```bash
# ルールセット作成
aws ses create-receipt-rule-set --region us-east-1 --rule-set-name n8n-email-rules

# アクティブ化
aws ses set-active-receipt-rule-set --region us-east-1 --rule-set-name n8n-email-rules
```

### Phase 3: S3設定

#### 3.1 メール保存用バケット作成
```bash
# バケット作成（us-east-1）
aws s3 mb s3://your-domain-n8n-emails --region us-east-1

# バージョニング有効化
aws s3api put-bucket-versioning --bucket your-domain-n8n-emails --versioning-configuration Status=Enabled
```

#### 3.2 バケットポリシー設定
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowSESPuts",
      "Effect": "Allow",
      "Principal": {
        "Service": "ses.amazonaws.com"
      },
      "Action": "s3:PutObject",
      "Resource": "arn:aws:s3:::your-domain-n8n-emails/*",
      "Condition": {
        "StringEquals": {
          "aws:Referer": "YOUR_AWS_ACCOUNT_ID"
        }
      }
    }
  ]
}
```

#### 3.3 ライフサイクルポリシー設定
```json
{
  "Rules": [
    {
      "ID": "DeleteOldEmails",
      "Status": "Enabled",
      "Filter": {"Prefix": ""},
      "Expiration": {"Days": 30}
    }
  ]
}
```

### Phase 4: 受信ルール設定

#### 4.1 S3アクション付きルール作成
```bash
aws ses put-receipt-rule --region us-east-1 \
  --rule-set-name n8n-email-rules \
  --rule '{
    "Name": "store-emails",
    "Enabled": true,
    "Recipients": ["your-domain.com"],
    "Actions": [
      {
        "S3Action": {
          "BucketName": "your-domain-n8n-emails",
          "ObjectKeyPrefix": "emails/"
        }
      }
    ]
  }'
```

### Phase 5: EventBridge設定

#### 5.1 EventBridge Rule作成
```bash
aws events put-rule --region us-east-1 \
  --name n8n-email-processor \
  --event-pattern '{
    "source": ["aws.s3"],
    "detail-type": ["Object Created"],
    "detail": {
      "bucket": {"name": ["your-domain-n8n-emails"]}
    }
  }'
```

#### 5.2 n8n Webhook URLをターゲットに設定
```bash
aws events put-targets --region us-east-1 \
  --rule n8n-email-processor \
  --targets '[{
    "Id": "1",
    "Arn": "https://your-n8n-domain.com/webhook/email-received",
    "HttpParameters": {
      "HeaderParameters": {
        "Content-Type": "application/json"
      }
    }
  }]'
```

### Phase 6: IAM権限設定

#### 6.1 EC2ロールにS3権限追加
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "s3:GetObject",
        "s3:ListBucket"
      ],
      "Resource": [
        "arn:aws:s3:::your-domain-n8n-emails",
        "arn:aws:s3:::your-domain-n8n-emails/*"
      ]
    }
  ]
}
```

## 🔧 n8nワークフロー例

### Webhookノード設定
- **HTTP Method**: POST
- **Path**: `/webhook/email-received`
- **Response Mode**: Respond to Webhook

### S3メール取得ノード
```javascript
// S3からメール取得
const bucketName = 'your-domain-n8n-emails';
const objectKey = $json.detail.object.key;

// AWS SDK使用してメール取得
const email = await $aws.s3.getObject({
  Bucket: bucketName,
  Key: objectKey
}).promise();

return email.Body.toString();
```

## 🧪 テスト手順

### 1. DNS設定確認
```bash
# MXレコード確認
dig MX your-domain.com

# TXTレコード確認（ドメイン検証）
dig TXT your-domain.com
```

### 2. SES設定確認
```bash
# ドメイン検証状態確認
aws ses get-identity-verification-attributes --region us-east-1 --identities your-domain.com

# 受信ルール確認
aws ses describe-receipt-rule-set --region us-east-1 --rule-set-name n8n-email-rules
```

### 3. テストメール送信
```bash
# 外部からテストメール送信
echo "Test email body" | mail -s "Test Subject" test@your-domain.com
```

## 🚨 トラブルシューティング

### よくある問題

#### MXレコードが反映されない
- DNS伝播に最大48時間かかる場合がある
- TTL値を短く設定（300秒推奨）

#### SESでメールが受信されない
```bash
# SES受信統計確認
aws ses get-send-statistics --region us-east-1
```

#### S3にメールが保存されない
- バケットポリシーのAWSアカウントID確認
- SESサービスの権限確認

#### EventBridgeが動作しない
```bash
# EventBridge Rule確認
aws events describe-rule --region us-east-1 --name n8n-email-processor

# ターゲット確認
aws events list-targets-by-rule --region us-east-1 --rule n8n-email-processor
```

## 📊 監視・ログ

### CloudWatch Logs確認
```bash
# SESログ確認
aws logs describe-log-groups --region us-east-1 --log-group-name-prefix /aws/ses

# EventBridgeログ確認
aws logs describe-log-groups --region us-east-1 --log-group-name-prefix /aws/events
```

### メトリクス監視
- SES受信数
- S3オブジェクト数
- EventBridge実行数
- n8nワークフロー実行数

## 💰 コスト最適化

### S3ライフサイクル最適化
- 30日後自動削除
- Intelligent Tiering使用検討

### SES使用量監視
- 月次受信数制限設定
- 異常な受信量アラート設定

### クロスリージョン転送最小化
- 必要最小限のデータのみ転送
- 圧縮・最適化検討