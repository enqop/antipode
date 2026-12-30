# Who belongs to the team.
resource "cloudflare_zero_trust_access_policy" "staff" {
  account_id = var.account_id
  name       = "The people of the observatory"
  decision   = "allow"
  include    = [{ email_domain = { domain = "quieto.example" } }]
}

# The office asks for a login, before the program hears about it.
resource "cloudflare_zero_trust_access_application" "office" {
  account_id = var.account_id
  type       = "self_hosted"
  name       = "Office"
  destinations = [
    { type = "public", uri = "quieto.example/office" },
  ]
  policies = [{ id = cloudflare_zero_trust_access_policy.staff.id, precedence = 1 }]
}

# Cloudflare compares each password at a login with the lists of stolen ones. If it
# is in there, the request gets a header:  exposed-credential-check
#   1: this pair of name and password.  3: one that is very similar.  4: this password.
resource "cloudflare_managed_transforms" "headers" {
  zone_id                  = var.zone_id
  managed_request_headers  = [{ id = "add_waf_credential_check_status_header", enabled = true }]
  managed_response_headers = []
}

# The key with which the build computer brings a new version. The build computer
# stands in the cellar, and its address is 203.0.113.20.
resource "cloudflare_account_token" "deploy" {
  account_id = var.account_id
  name       = "deploy"
  policies = [
    {
      effect = "allow"
      permission_groups = [
        { id = data.cloudflare_account_api_token_permission_groups_list.programs.result[0].id },
        { id = data.cloudflare_account_api_token_permission_groups_list.database.result[0].id },
      ]
      resources = jsonencode({ "com.cloudflare.api.account.${var.account_id}" = "*" })
    },
  ]
}

data "cloudflare_account_api_token_permission_groups_list" "programs" {
  account_id = var.account_id
  name       = "Workers Scripts Write"
}
data "cloudflare_account_api_token_permission_groups_list" "database" {
  account_id = var.account_id
  name       = "D1 Write"
}
