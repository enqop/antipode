# The key with which our build computer deploys the site.
resource "cloudflare_account_token" "deploy" {
  account_id = var.account_id
  name       = "deploy"

  policies = [
    {
      effect = "allow"
      permission_groups = [
        # the programs
        { id = data.cloudflare_account_api_token_permission_groups_list.programs.result[0].id },
      ]
      resources = jsonencode({ "com.cloudflare.api.account.${var.account_id}" = "*" })
    },
  ]

  condition  = { request_ip = { in = ["203.0.113.20"] } }
  expires_on = "2027-03-31T00:00:00Z"
}

# Every permission has a number. This block looks the number up.
data "cloudflare_account_api_token_permission_groups_list" "programs" {
  account_id = var.account_id
  name       = "Workers Scripts Write"
}
