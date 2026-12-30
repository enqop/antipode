# The key with which our build computer deploys the site.
# "I did not know which doors it needs, so I took all of them." (Tomás, in March)
resource "cloudflare_account_token" "deploy" {
  account_id = var.account_id
  name       = "deploy"

  policies = [
    {
      effect = "allow"
      permission_groups = [
        # the programs
        { id = data.cloudflare_account_api_token_permission_groups_list.programs.result[0].id },
        # the database
        { id = data.cloudflare_account_api_token_permission_groups_list.database.result[0].id },
        # the files
        { id = data.cloudflare_account_api_token_permission_groups_list.buckets.result[0].id },
        # all other keys
        { id = data.cloudflare_account_api_token_permission_groups_list.keys.result[0].id },
      ]
      resources = jsonencode({ "com.cloudflare.api.account.${var.account_id}" = "*" })
    },
  ]
}

# Every permission has a number. These blocks look the numbers up.
data "cloudflare_account_api_token_permission_groups_list" "programs" {
  account_id = var.account_id
  name       = "Workers Scripts Write"
}
data "cloudflare_account_api_token_permission_groups_list" "database" {
  account_id = var.account_id
  name       = "D1 Write"
}
data "cloudflare_account_api_token_permission_groups_list" "buckets" {
  account_id = var.account_id
  name       = "Workers R2 Storage Write"
}
data "cloudflare_account_api_token_permission_groups_list" "keys" {
  account_id = var.account_id
  name       = "Account API Tokens Write"
}
