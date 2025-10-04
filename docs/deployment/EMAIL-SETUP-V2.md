# SES + S3 メール受信システム セットアップガイド（改善版）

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
# ap-northeast-1リージョンでSES Identity作成
aws ses put-identity --region ap-northeast-1 --identity your-domain.com
```

### Phase 2: SES設定

#### 2.1 ドメイン検証
```bash
# 検証用TXTレコード取得
aws ses get-identity-verification-attributes --region ap-northeast-1 --identities your-domain.com

# DKIM設定有効化
aws ses put-identity-dkim-attributes --region ap-northeast-1 --identity your-domain.com --dkim-enabled
```

#### 2.2 MXレコード設定
Route 53に以下のレコードを追加：
```
Type: MX
Name: your-domain.com
Value: 10 inbound-smtp.ap-northeast-1.amazonaws.com
TTL: 300
```

#### 2.3 受信ルールセット作成
```bash
# ルールセット作成
aws ses create-receipt-rule-set --region ap-northeast-1 --rule-set-name n8n-email-rules

# アクティブ化
aws ses set-active-receipt-rule-set --region ap-northeast-1 --rule-set-name n8n-email-rules
```

### Phase 3: S3設定

#### 3.1 メール保存用バケット作成
```bash
# バケット作成（ap-northeast-1）
aws s3 mb s3://your-domain-n8n-emails --region ap-northeast-1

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
aws ses put-receipt-rule --region ap-northeast-1 \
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

### Phase 5: n8n S3 Trigger設定

#### 5.1 n8nでS3 Triggerノード作成
- **Node Type**: "S3 Trigger"
- **Bucket Name**: "your-domain-n8n-emails"
- **Region**: "ap-northeast-1"
- **Prefix**: "emails/"
- **Poll Interval**: 30秒

#### 5.2 AWS認証情報設定
- **Access Key ID**: EC2 IAMロール使用
- **Secret Access Key**: EC2 IAMロール使用
- **Region**: ap-northeast-1

#### 5.3 トリガーオプション設定
- **Delete After Processing**: false
- **Include Metadata**: true
- **Max Items**: 10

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

### Phase 7: n8nワークフロー作成

#### 7.1 S3 Triggerノード設定確認
- 既にPhase 5で作成済み

#### 7.2 S3メール取得ノード作成
```javascript
// S3 Triggerからファイル情報取得
const bucketName = $json.bucket;
const objectKey = $json.key;

// S3からメール取得
const params = {
  Bucket: bucketName,
  Key: objectKey
};
```

#### 7.3 MIMEパーサーノード作成
- メールヘッダー解析
- 本文抽出
- 添付ファイル処理

#### 7.4 カスタムロジックノード作成
- 送信者フィルタリング
- 件名ベース処理分岐
- 添付ファイル保存

#### 7.5 エラーハンドリング追加
- S3アクセスエラー処理
- MIME解析エラー処理
- ポーリング失敗時の再試行

## 🧪 テスト・検証フェーズ

### 設定確認テスト
- [ ] **DNS設定確認**
  ```bash
  dig MX your-domain.com
  dig TXT your-domain.com
  nslookup -type=CNAME dkim1._domainkey.your-domain.com
  ```

- [ ] **SES設定確認**
  ```bash
  aws ses get-identity-verification-attributes --region ap-northeast-1 --identities your-domain.com
  aws ses describe-receipt-rule-set --region ap-northeast-1 --rule-set-name n8n-email-rules
  ```

- [ ] **S3設定確認**
  ```bash
  aws s3api get-bucket-policy --bucket your-domain-n8n-emails
  aws s3api get-bucket-lifecycle-configuration --bucket your-domain-n8n-emails
  ```

### 機能テスト
- [ ] **テストメール送信**
  ```bash
  echo "Test email body" | mail -s "Test Subject" test@your-domain.com
  ```

- [ ] **S3保存確認**
  ```bash
  aws s3 ls s3://your-domain-n8n-emails/emails/ --recursive
  ```

- [ ] **n8n S3 Trigger動作確認**
  - n8nワークフロー実行ログ確認
  - S3ポーリング状況確認

- [ ] **n8nワークフロー実行確認**
  - S3 Trigger発動ログ確認
  - メール処理結果確認
  - エラーログ確認

## 📊 監視・運用設定

### CloudWatch設定
- [ ] **SESメトリクス監視**
  - 受信数
  - エラー率
  - 処理時間

- [ ] **S3メトリクス監視**
  - オブジェクト数
  - ストレージ使用量
  - リクエスト数

- [ ] **n8n S3 Triggerメトリクス監視**
  - ポーリング頻度
  - トリガー実行数
  - 処理遅延

### アラート設定
- [ ] **SES受信失敗アラート**
- [ ] **S3保存失敗アラート**
- [ ] **n8nワークフロー失敗アラート**
- [ ] **コスト異常アラート**

## ⚠️ 重要な注意事項

### リージョン制約
- **SES受信**: ap-northeast-1対応確認済み（2019年から）
- **同一リージョン**: データ転送料金不要
- **低レイテンシ**: 東京リージョン内通信

### セキュリティ
- **スパム対策**: SESフィルタリング設定必須
- **アクセス制御**: IAM最小権限原則
- **暗号化**: 保存時・転送時暗号化必須

### コスト管理
- **ライフサイクル**: 古いメール自動削除
- **監視**: 使用量・コスト定期確認
- **最適化**: 不要な機能無効化

## 🚀 実装スケジュール例

| フェーズ | 所要時間 | 依存関係 |
|---------|---------|----------|
| Phase 1 | 30分 | ドメイン取得済み |
| Phase 2 | 20分 | Phase 1完了 |
| Phase 3 | 15分 | Phase 1,2完了 |
| Phase 4 | 15分 | Phase 3完了 |
| Phase 5 | 10分 | 既存EC2ロール |
| Phase 6 | 30分 | Phase 4完了 |
| テスト | 20分 | 全Phase完了 |
| 監視設定 | 20分 | テスト完了 |

**総所要時間**: 約2.5時間（DNS伝播時間除く）
**改善効果**: 1時間短縮、シンプル化

## 🎯 改善ポイント

### 1. リージョン統一
- **Before**: us-east-1（SES）→ ap-northeast-1（n8n）
- **After**: ap-northeast-1（SES + S3 + n8n）
- **効果**: クロスリージョン転送不要、レイテンシ改善

### 2. アーキテクチャ簡素化
- **Before**: SES → S3 → EventBridge → n8n Webhook
- **After**: SES → S3 → n8n S3 Trigger
- **効果**: EventBridge不要、設定簡素化

### 3. コスト削減
- **EventBridge料金**: 削減
- **データ転送料金**: 削減
- **運用コスト**: 削減