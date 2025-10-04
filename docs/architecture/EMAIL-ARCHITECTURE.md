# SES + S3 メール受信アーキテクチャ

## 🏗️ システム構成図

```
┌─────────────────────────────────────────────────────────────────┐
│                        Internet                                  │
└─────────────────────┬───────────────────────────────────────────┘
                      │ SMTP (Port 25)
                      ▼
┌─────────────────────────────────────────────────────────────────┐
│                    Route 53 DNS                                 │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │ MX Record: 10 inbound-smtp.ap-northeast-1.amazonaws.com    ││
│  │ TXT Record: Domain Verification                             ││
│  │ CNAME Records: DKIM Keys                                    ││
│  └─────────────────────────────────────────────────────────────┘│
└─────────────────────┬───────────────────────────────────────────┘
                      │
                      ▼
┌─────────────────────────────────────────────────────────────────┐
│              Amazon SES (ap-northeast-1)                       │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │ Receipt Rule Set: n8n-email-rules                          ││
│  │ ├─ Domain Verification                                      ││
│  │ ├─ DKIM Authentication                                      ││
│  │ ├─ Spam Filtering                                           ││
│  │ └─ S3 Action: Store to Bucket                               ││
│  └─────────────────────────────────────────────────────────────┘│
└─────────────────────┬───────────────────────────────────────────┘
                      │ MIME Email
                      ▼
┌─────────────────────────────────────────────────────────────────┐
│              S3 Bucket (ap-northeast-1)                        │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │ Bucket: your-domain-n8n-emails                             ││
│  │ ├─ Path: emails/YYYY/MM/DD/messageId                       ││
│  │ ├─ Format: Raw MIME                                        ││
│  │ ├─ Encryption: SSE-S3                                      ││
│  │ ├─ Lifecycle: 30 days auto-delete                          ││
│  │ └─ Bucket Policy: SES write permission                     ││
│  └─────────────────────────────────────────────────────────────┘│
└─────────────────────┬───────────────────────────────────────────┘
                      │ Direct S3 Polling
                      ▼
┌─────────────────────────────────────────────────────────────────┐
│                EC2 n8n Instance (ap-northeast-1)               │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │ n8n S3 Trigger Node                                         ││
│  │ ├─ Bucket: your-domain-n8n-emails                          ││
│  │ ├─ Prefix: emails/                                          ││
│  │ ├─ Poll Interval: 30s                                       ││
│  │ └─ Trigger: Email Processing Workflow                       ││
│  └─────────────────────────────────────────────────────────────┘│
│  ┌─────────────────────────────────────────────────────────────┐│
│  │ Email Processing Workflow                                   ││
│  │ ├─ S3 Get Object (Same region)                             ││
│  │ ├─ MIME Parser                                              ││
│  │ ├─ Attachment Extraction                                    ││
│  │ ├─ Content Analysis                                         ││
│  │ └─ Custom Business Logic                                    ││
│  └─────────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────────┘
```

## 🔄 データフロー詳細

### 1. メール受信フロー
```
Email Sender → Internet → Route 53 MX → SES → S3 → n8n S3 Trigger
```

### 2. 処理フロー
```
n8n S3 Trigger → S3 GetObject → MIME Parse → Business Logic → Response
```

## 📊 コンポーネント仕様

### Route 53 DNS設定
| レコードタイプ | 名前 | 値 | TTL |
|---------------|------|-----|-----|
| MX | your-domain.com | 10 inbound-smtp.ap-northeast-1.amazonaws.com | 300 |
| TXT | your-domain.com | "amazonses:verification-token" | 300 |
| CNAME | dkim1._domainkey | dkim1.hash.dkim.amazonses.com | 300 |
| CNAME | dkim2._domainkey | dkim2.hash.dkim.amazonses.com | 300 |

### SES受信ルール
```json
{
  "Name": "store-emails",
  "Enabled": true,
  "Recipients": ["your-domain.com"],
  "Actions": [
    {
      "S3Action": {
        "BucketName": "your-domain-n8n-emails",
        "ObjectKeyPrefix": "emails/",
        "KmsKeyArn": null
      }
    }
  ]
}
```

### S3バケット設定
```json
{
  "BucketName": "your-domain-n8n-emails",
  "Region": "ap-northeast-1",
  "Encryption": "SSE-S3",
  "Versioning": "Enabled",
  "LifecyclePolicy": {
    "Rules": [
      {
        "ID": "DeleteOldEmails",
        "Status": "Enabled",
        "Expiration": {"Days": 30}
      }
    ]
  }
}
```

### n8n S3 Trigger設定
```json
{
  "NodeType": "S3 Trigger",
  "BucketName": "your-domain-n8n-emails",
  "Region": "ap-northeast-1",
  "Prefix": "emails/",
  "PollInterval": 30,
  "Options": {
    "DeleteAfterProcessing": false,
    "IncludeMetadata": true,
    "MaxItems": 10
  }
}
```

## 🔒 セキュリティ設計

### IAM権限設計
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "SESReceivePermission",
      "Effect": "Allow",
      "Principal": {"Service": "ses.amazonaws.com"},
      "Action": "s3:PutObject",
      "Resource": "arn:aws:s3:::your-domain-n8n-emails/*"
    },
    {
      "Sid": "N8nReadPermission",
      "Effect": "Allow",
      "Principal": {"AWS": "arn:aws:iam::ACCOUNT:role/n8n-ec2-role"},
      "Action": ["s3:GetObject", "s3:ListBucket"],
      "Resource": [
        "arn:aws:s3:::your-domain-n8n-emails",
        "arn:aws:s3:::your-domain-n8n-emails/*"
      ]
    }
  ]
}
```

### ネットワークセキュリティ
- **暗号化**: S3保存時暗号化（SSE-S3）
- **転送暗号化**: HTTPS通信（EventBridge → n8n）
- **アクセス制御**: IAMロールベース最小権限
- **監査**: CloudTrail全API呼び出しログ

## 📈 スケーラビリティ設計

### 処理能力
- **SES受信**: 無制限（リージョン制限内）
- **S3保存**: 無制限
- **n8n S3 Trigger**: ポーリング間隔依存（30秒推奨）
- **n8n処理**: EC2インスタンス性能依存

### 拡張オプション
1. **マルチインスタンス**: ALB + 複数EC2
2. **リアルタイム処理**: S3 Event → Lambda → n8n Webhook
3. **SQS Queue**: 非同期処理バッファ
4. **RDS**: SQLite → RDS移行

## 💰 コスト分析

### 月額コスト見積もり（1,000通/月想定）
| サービス | 使用量 | 単価 | 月額 |
|---------|--------|------|------|
| SES受信 | 1,000通 | $0.10/1,000通 | $0.10 |
| S3ストレージ | 1GB | $0.023/GB | $0.02 |
| S3リクエスト | 1,000回 | $0.0004/1,000回 | $0.0004 |
| **合計** | | | **$0.12** |

**改善効果**: EventBridge不要、クロスリージョン転送不要でコスト削減

### コスト最適化施策
1. **ライフサイクル**: 30日自動削除
2. **圧縮**: メール内容の圧縮保存
3. **フィルタリング**: 不要メールの事前除外
4. **バッチ処理**: 複数メール一括処理

## 🚨 障害対応・監視

### 監視項目
- SES受信エラー率
- S3保存失敗率
- n8n S3 Triggerポーリング状況
- n8nワークフロー実行時間
- 同一リージョン内レイテンシ

### アラート設定
```json
{
  "MetricName": "SESReceiptFailure",
  "Threshold": 5,
  "ComparisonOperator": "GreaterThanThreshold",
  "EvaluationPeriods": 2,
  "AlarmActions": ["arn:aws:sns:us-east-1:ACCOUNT:ses-alerts"]
}
```

### 障害復旧手順
1. **SES障害**: 代替MXレコード設定
2. **S3障害**: 代替バケット切り替え
3. **n8n S3 Trigger障害**: ポーリング間隔調整
4. **n8n障害**: EC2インスタンス再起動

## 🔧 運用・メンテナンス

### 定期メンテナンス
- **週次**: S3使用量確認
- **月次**: コスト分析
- **四半期**: セキュリティ監査
- **年次**: アーキテクチャ見直し

### バックアップ戦略
- **S3**: Cross-Region Replication
- **設定**: Infrastructure as Code (CDK)
- **ワークフロー**: n8n設定エクスポート