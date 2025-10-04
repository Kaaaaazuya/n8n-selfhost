# AWS n8n セルフホスト アーキテクチャ

## 構成概要

```
User → Internet Gateway → EC2 (Docker + n8n) → SQLite Database
                              ↓
                        Secrets Manager
                              ↓
                      Amazon Bedrock (AI Agent)

Email System (ap-northeast-1):
Internet → Route 53 (MX) → SES → S3 → n8n S3 Trigger
```

## コンポーネント詳細

### ネットワーク層

#### VPC (Virtual Private Cloud)
- **役割**: 独立したプライベートネットワーク環境を提供
- **設定**: CIDR 10.0.0.0/16

#### Internet Gateway
- **役割**: VPCとインターネット間の通信を可能にする
- **用途**: ユーザーからのHTTPS/HTTPアクセスを受信

#### Public Subnet
- **役割**: インターネットからアクセス可能なリソース配置用
- **配置リソース**: Application Load Balancer
- **CIDR**: 10.0.1.0/24

#### Public Subnetのみ
- **役割**: EC2インスタンスを配置し、直接アクセスを可能にする
- **配置リソース**: EC2 t3.micro
- **CIDR**: 10.0.1.0/24
- **コスト最適化**: NAT Gateway不要、シングルAZ構成

### アプリケーション層

#### EC2 Instance (t3.micro)
- **役割**: n8nアプリケーションのホスト環境
- **特徴**:
  - コスト最適化されたインスタンスタイプ
  - Docker + Docker Composeでn8n実行
  - 直接HTTPアクセス可能
  - 自動起動設定
- **ポート**: 80 (HTTPアクセス)
- **コスト**: 約$8-10/月

### データ層

#### SQLite Database
- **役割**: n8nのワークフロー、実行履歴、設定データの永続化
- **特徴**:
  - ファイルベースの軽量データベース
  - サーバー不要、メンテナンスフリー
  - 個人利用に最適
  - EC2ローカルストレージに保存
- **ファイルパス**: /home/ec2-user/n8n-data/database.sqlite
- **コスト**: 無料（EC2ストレージに含まれる）

#### ローカルストレージ
- **役割**: n8nのファイルデータ永続化
- **用途**:
  - ワークフローファイル
  - アップロードファイル
  - カスタムノード
- **パス**: /home/ec2-user/n8n-data/
- **コスト**: EBSストレージ料金（約$1-2/月）

### メール受信システム（us-east-1）

#### Amazon SES (Simple Email Service)
- **役割**: インバウンドメール受信
- **リージョン**: us-east-1（受信対応リージョン）
- **機能**:
  - ドメイン検証（DKIM, SPF, DMARC）
  - 受信ルール設定
  - スパムフィルタリング
- **制約**: 受信は限定リージョンのみ対応

#### S3 Bucket (Email Storage)
- **役割**: 受信メールの生データ保存
- **形式**: MIME形式の生メール
- **特徴**:
  - 自動暗号化（SSE-S3）
  - ライフサイクルポリシー（30日自動削除）
  - SES専用バケットポリシー
- **コスト**: $0.023/GB + リクエスト料金

#### Amazon EventBridge
- **役割**: S3イベントからn8nへの通知
- **トリガー**: S3 ObjectCreated イベント
- **ターゲット**: n8n Webhook URL
- **利点**: 柔軟なルーティング、フィルタリング

#### Route 53 (DNS)
- **役割**: メール受信用DNS設定
- **設定レコード**:
  - MXレコード: inbound-smtp.us-east-1.amazonaws.com
  - TXTレコード: ドメイン検証用
  - DKIM CNAMEレコード: セキュリティ強化

### セキュリティ・管理層

#### Secrets Manager
- **役割**: 認証情報の安全な管理
- **管理対象**:
  - n8n管理者認証情報（admin/自動生成パスワード）
  - n8n暗号化キー（64文字）
- **特徴**: EC2からIAMロール経由でアクセス

#### Amazon Bedrock
- **役割**: AI Agent機能の提供
- **機能**:
  - 大規模言語モデル（LLM）へのアクセス
  - Claude、Llama等のFoundation Modelsを利用
  - n8nワークフローからのAI処理実行
- **用途**:
  - テキスト生成・要約
  - 自然言語処理
  - チャットボット機能

#### Security Groups
- **EC2 Security Group**: インターネットからの80ポート（HTTP）および22ポート（SSH）アクセス許可

#### IAM Roles
- **EC2 Instance Role**: Secrets Manager、Bedrockアクセス権限
- **Instance Profile**: EC2インスタンスにIAMロールをアタッチ

## データフロー

### Webアプリケーション
1. **ユーザーアクセス**: Internet Gateway経由でEC2にHTTPリクエスト
2. **アプリケーション処理**: Docker上のn8nがワークフロー実行
3. **AI処理**: 必要に応じてBedrockのAI Agentを呼び出し
4. **データ永続化**: SQLiteにメタデータ、ローカルストレージにファイル保存
5. **認証情報取得**: Secrets Managerから安全にn8n認証情報取得

### メール受信システム
1. **メール受信**: Route 53 MXレコード → SES（us-east-1）
2. **メール保存**: SES → S3バケット（MIME形式）
3. **イベント通知**: S3 ObjectCreated → EventBridge
4. **ワークフロー起動**: EventBridge → n8n Webhook（ap-northeast-1）
5. **メール処理**: n8n → S3からメール取得・パース・処理

## コスト最適化・シンプル構成

### 基本システム
- **Single Instance**: 個人利用向けシングルEC2インスタンス構成
- **Cost Optimization**: 月額$10-15で運用可能
- **Simplicity**: サーバーレスサービス不使用、メンテナンスフリー
- **Backup**: EBSスナップショットでデータバックアップ可能
- **Scalability**: 必要に応じてインスタンスタイプ変更可能

### メールシステム追加コスト
- **SES受信**: $0.10/1,000通
- **S3ストレージ**: $0.023/GB（us-east-1）
- **EventBridge**: $1.00/100万イベント
- **データ転送**: クロスリージョン料金（最小限）
- **月額追加**: +$1-3（月1,000通想定）

### セキュリティ考慮事項
- **スパム対策**: SES受信ルールでフィルタリング
- **暗号化**: S3保存時暗号化（SSE-S3）
- **アクセス制御**: IAMロール最小権限
- **監視**: CloudWatch Logsでメール受信ログ
- **制約**: SES受信はus-east-1等限定リージョンのみ