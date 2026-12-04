#!/usr/bin/env bash
# Upload the site to S3 and refresh CloudFront.
# Usage: BUCKET=my-site-bucket DISTRIBUTION_ID=E123ABC ./deploy/deploy.sh
# Needs the AWS CLI v2, signed in with rights to s3:PutObject/DeleteObject/ListBucket
# on the bucket and cloudfront:CreateInvalidation on the distribution.
set -euo pipefail
: "${BUCKET:?Set BUCKET to the S3 bucket name}"
: "${DISTRIBUTION_ID:?Set DISTRIBUTION_ID to the CloudFront distribution ID}"
cd "$(dirname "$0")/../public"

# Static assets: cache for a day at the edge and in browsers.
aws s3 sync assets "s3://$BUCKET/assets" --delete \
  --cache-control "public, max-age=86400" --exclude "*.txt"

# The page itself: always revalidate so a new deploy shows up right away.
aws s3 cp index.html "s3://$BUCKET/index.html" \
  --content-type "text/html; charset=utf-8" --cache-control "no-cache"

# One wildcard path counts as a single invalidation path.
aws cloudfront create-invalidation --distribution-id "$DISTRIBUTION_ID" --paths "/*" \
  --query 'Invalidation.Id' --output text
echo "Deployed to s3://$BUCKET"
