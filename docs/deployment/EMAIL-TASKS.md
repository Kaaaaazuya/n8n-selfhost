# SES + S3 メール受信システム - 実装タスク一覧

## 📋 Phase別実装タスク

### Phase 1: ドメイン・DNS設定 ⏱️ 30分

#### ✅ 事前確認
- [ ] ドメイン取得済み確認
- [ ] Route 53でドメイン管理確認
- [ ] AWS CLI設定確認（us-east-1アクセス）

#### 🔧 DNS設定タスク
- [ ] **Route 53ホストゾーン確認**
  ```bash
  aws route53 list-hosted-zones-by-name --dns-name your-domain.com
  ```

- [ ] **SESドメイン登録**
  ```bash
  aws ses put-identity --region us-east-1 --identity your-domain.com
  ```

- [ ] **ドメイン検証TXTレコード追加**
  - Route 53コンソールで検証用TXTレコード追加
  - DNS伝播待機（最大48時間、通常15分）

- [ ] **DKIM設定有効化**
  ```bash
  aws ses put-identity-dkim-attributes --region us-east-1 --identity your-domain.com --dkim-enabled
  ```

- [ ] **DKIM CNAMEレコード追加**
  - 3つのCNAMEレコードをRoute 53に追加

- [ ] **MXレコード追加**
  ```
  Type: MX
  Name: your-domain.com
  Value: 10 inbound-smtp.us-east-1.amazonaws.com
  TTL: 300
  ```

---

### Phase 2: S3設定 ⏱️ 20分

#### 🪣 S3バケット作成
- [ ] **メール保存用バケット作成**
  ```bash
  aws s3 mb s3://your-domain-n8n-emails --region us-east-1
  ```

- [ ] **バケット暗号化設定**
  ```bash
  aws s3api put-bucket-encryption --bucket your-domain-n8n-emails \
    --server-side-encryption-configuration '{
      "Rules": [{
        "ApplyServerSideEncryptionByDefault": {
          "SSEAlgorithm": "AES256"
        }
      }]
    }'
  ```

- [ ] **バケットポリシー設定**
  - SESからの書き込み権限付与
  - AWSアカウントID確認・設定

- [ ] **ライフサイクルポリシー設定**
  ```json
  {
    "Rules": [{
      "ID": "DeleteOldEmails",
      "Status": "Enabled",
      "Filter": {"Prefix": ""},
      "Expiration": {"Days": 30}
    }]
  }
  ```

- [ ] **バージョニング有効化**
  ```bash
  aws s3api put-bucket-versioning --bucket your-domain-n8n-emails \
    --versioning-configuration Status=Enabled
  ```

---

### Phase 3: SES受信ルール設定 ⏱️ 15分

#### 📧 受信ルール作成
- [ ] **ルールセット作成**
  ```bash
  aws ses create-receipt-rule-set --region us-east-1 --rule-set-name n8n-email-rules
  ```

- [ ] **ルールセットアクティブ化**
  ```bash
  aws ses set-active-receipt-rule-set --region us-east-1 --rule-set-name n8n-email-rules
  ```

- [ ] **S3アクション付きルール作成**
  ```bash
  aws ses put-receipt-rule --region us-east-1 \
    --rule-set-name n8n-email-rules \
    --rule '{
      "Name": "store-emails",
      "Enabled": true,
      "Recipients": ["your-domain.com"],
      "Actions": [{
        "S3Action": {
          "BucketName": "your-domain-n8n-emails",
          "ObjectKeyPrefix": "emails/"
        }
      }]
    }'
  ```

---

### Phase 4: EventBridge設定 ⏱️ 25分

#### 🔔 イベント通知設定
- [ ] **S3イベント通知有効化**
  ```bash
  aws s3api put-bucket-notification-configuration \
    --bucket your-domain-n8n-emails \
    --notification-configuration '{
      "EventBridgeConfiguration": {}
    }'
  ```

- [ ] **EventBridge Rule作成**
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

- [ ] **n8n Webhook URL設定**
  - n8nでWebhookノード作成
  - Webhook URL取得
  - EventBridgeターゲット設定

- [ ] **EventBridgeターゲット追加**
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

---

### Phase 5: IAM権限設定 ⏱️ 15分

#### 🔐 権限設定
- [ ] **EC2ロールにS3権限追加**
  ```json
  {
    "Version": "2012-10-17",
    "Statement": [{
      "Effect": "Allow",
      "Action": [
        "s3:GetObject",
        "s3:ListBucket"
      ],
      "Resource": [
        "arn:aws:s3:::your-domain-n8n-emails",
        "arn:aws:s3:::your-domain-n8n-emails/*"
      ]
    }]
  }
  ```

- [ ] **EventBridge実行権限確認**
- [ ] **SES受信権限確認**

---

### Phase 6: n8nワークフロー作成 ⏱️ 45分

#### 🔄 ワークフロー実装
- [ ] **Webhookノード作成**
  - Path: `/webhook/email-received`
  - Method: POST
  - Response Mode: Respond to Webhook

- [ ] **S3メール取得ノード作成**
  ```javascript
  // EventBridgeペイロードからS3情報取得
  const bucketName = $json.detail.bucket.name;
  const objectKey = $json.detail.object.key;
  
  // S3からメール取得
  const params = {
    Bucket: bucketName,
    Key: objectKey
  };
  ```

- [ ] **MIMEパーサーノード作成**
  - メールヘッダー解析
  - 本文抽出
  - 添付ファイル処理

- [ ] **カスタムロジックノード作成**
  - 送信者フィルタリング
  - 件名ベース処理分岐
  - 添付ファイル保存

- [ ] **エラーハンドリング追加**
  - S3アクセスエラー処理
  - MIME解析エラー処理
  - 通知失敗時の再試行

---

## 🧪 テスト・検証フェーズ ⏱️ 30分

### 設定確認テスト
- [ ] **DNS設定確認**
  ```bash
  dig MX your-domain.com
  dig TXT your-domain.com
  nslookup -type=CNAME dkim1._domainkey.your-domain.com
  ```

- [ ] **SES設定確認**
  ```bash
  aws ses get-identity-verification-attributes --region us-east-1 --identities your-domain.com
  aws ses describe-receipt-rule-set --region us-east-1 --rule-set-name n8n-email-rules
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

- [ ] **EventBridge動作確認**
  ```bash
  aws events list-targets-by-rule --region us-east-1 --rule n8n-email-processor
  ```

- [ ] **n8nワークフロー実行確認**
  - Webhook受信ログ確認
  - メール処理結果確認
  - エラーログ確認

---

## 📊 監視・運用設定 ⏱️ 20分

### CloudWatch設定
- [ ] **SESメトリクス監視**
  - 受信数
  - エラー率
  - 処理時間

- [ ] **S3メトリクス監視**
  - オブジェクト数
  - ストレージ使用量
  - リクエスト数

- [ ] **EventBridgeメトリクス監視**
  - イベント数
  - 失敗率
  - 実行時間

### アラート設定
- [ ] **SES受信失敗アラート**
- [ ] **S3保存失敗アラート**
- [ ] **n8nワークフロー失敗アラート**
- [ ] **コスト異常アラート**

---

## ⚠️ 重要な注意事項

### リージョン制約
- **SES受信**: us-east-1, us-west-2, eu-west-1のみ対応
- **クロスリージョン**: データ転送料金発生
- **レイテンシ**: 地理的距離による遅延

### セキュリティ
- **スパム対策**: SESフィルタリング設定必須
- **アクセス制御**: IAM最小権限原則
- **暗号化**: 保存時・転送時暗号化必須

### コスト管理
- **ライフサイクル**: 古いメール自動削除
- **監視**: 使用量・コスト定期確認
- **最適化**: 不要な機能無効化

---

## 🚀 実装スケジュール例

| フェーズ | 所要時間 | 依存関係 |
|---------|---------|----------|
| Phase 1 | 30分 | ドメイン取得済み |
| Phase 2 | 20分 | Phase 1完了 |
| Phase 3 | 15分 | Phase 1,2完了 |
| Phase 4 | 25分 | Phase 3完了 |
| Phase 5 | 15分 | 既存EC2ロール |
| Phase 6 | 45分 | Phase 4完了 |
| テスト | 30分 | 全Phase完了 |
| 監視設定 | 20分 | テスト完了 |

**総所要時間**: 約3.5時間（DNS伝播時間除く）