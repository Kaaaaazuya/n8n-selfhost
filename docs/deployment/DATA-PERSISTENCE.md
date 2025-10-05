# データ永続化ガイド

## 概要

EC2インスタンス停止時にn8nのデータを保護するため、専用EBSボリュームを使用してデータを永続化します。

## EBSボリューム設定

### 仕様
- **サイズ**: 10GB
- **タイプ**: gp3（汎用SSD）
- **削除保護**: deleteOnTermination: false
- **マウントポイント**: /data/n8n
- **月額コスト**: 約$0.96

### 自動設定内容

CDKデプロイ時に以下が自動実行されます：

```bash
# EBSボリュームのフォーマット（冪等性あり）
if ! file -s /dev/xvdf | grep -q "ext4 filesystem"; then mkfs -t ext4 /dev/xvdf; fi

# マウントポイント作成
mkdir -p /data

# ボリュームマウント
mount /dev/xvdf /data

# 永続マウント設定
echo "/dev/xvdf /data ext4 defaults,nofail 0 2" >> /etc/fstab

# n8nデータディレクトリ作成
mkdir -p /data/n8n

# 既存データの自動移行（初回のみ）
if [ -d "/home/ec2-user/n8n-data" ] && [ -n "$(ls -A /home/ec2-user/n8n-data)" ]; then
  rsync -av /home/ec2-user/n8n-data/ /data/n8n/
fi

chown -R ec2-user:ec2-user /data/n8n
```

## データ保護の仕組み

### インスタンス停止時
- ✅ EBSボリュームは保持される
- ✅ n8nのワークフロー、設定、履歴が保護される
- ✅ SQLiteデータベースが保護される

### インスタンス開始時
- ✅ EBSボリュームが自動マウントされる
- ✅ n8nが既存データで起動する
- ✅ 全ての設定とワークフローが復元される

## 運用方法

### インスタンス停止
```bash
# AWS CLIでインスタンス停止
aws ec2 stop-instances --instance-ids i-1234567890abcdef0

# または AWS コンソールから停止
```

### インスタンス開始
```bash
# AWS CLIでインスタンス開始
aws ec2 start-instances --instance-ids i-1234567890abcdef0

# または AWS コンソールから開始
```

### データ確認
```bash
# SSH接続後、データ確認
ssh -i your-key.pem ec2-user@<PUBLIC_IP>
ls -la /data/n8n/
```

## バックアップ

### EBSスナップショット作成
```bash
# ボリュームID確認
aws ec2 describe-volumes --filters "Name=tag:Name,Values=*n8n*"

# スナップショット作成
aws ec2 create-snapshot --volume-id vol-1234567890abcdef0 --description "n8n-backup-$(date +%Y%m%d)"
```

### 自動バックアップ（オプション）
```bash
# crontabで毎日バックアップ
0 2 * * * aws ec2 create-snapshot --volume-id vol-1234567890abcdef0 --description "n8n-daily-backup-$(date +\%Y\%m\%d)"
```

## トラブルシューティング

### マウントエラー
```bash
# マウント状態確認
df -h
mount | grep /data

# 手動マウント
sudo mount /dev/xvdf /data
```

### データ移行（初回のみ）
```bash
# 既存データがある場合の移行
sudo cp -r /home/ec2-user/n8n-data/* /data/n8n/
sudo chown -R ec2-user:ec2-user /data/n8n/
```

## コスト最適化

### 使用しない時の停止
- インスタンス停止でEC2料金（約$8-10/月）を節約
- EBSボリューム料金（約$1/月）のみ継続
- 必要時にすぐ復旧可能

### 長期間使用しない場合
```bash
# スナップショット作成後、ボリューム削除
aws ec2 create-snapshot --volume-id vol-1234567890abcdef0
aws ec2 delete-volume --volume-id vol-1234567890abcdef0
```

## セキュリティ

### 暗号化（オプション）
EBSボリュームの暗号化を有効にする場合：

```typescript
// CDKで暗号化有効化
volume: ec2.BlockDeviceVolume.ebs(10, {
  volumeType: ec2.EbsDeviceVolumeType.GP3,
  deleteOnTermination: false,
  encrypted: true,
}),
```

### アクセス制御
- EBSボリュームはEC2インスタンスからのみアクセス可能
- IAMロールによる適切な権限管理
- セキュリティグループによるネットワーク制御