resource "cloudflare_ruleset" "managed" {
  zone_id = var.zone_id
  name    = "Rules from Cloudflare"
  kind    = "zone"
  phase   = "http_request_firewall_managed"

  rules = [
    {
      description = "The Cloudflare Managed Ruleset"
      expression  = "true"
      action      = "execute"
      action_parameters = {
        id = "efb7b8c949ac4650a09736fc376e9aee"

        # Since November. A rule has blocked a text of Rui:
        # 1c9f0a7e2b6d4c58a3e7f20b91d6ce44, "SQL in a text"
        overrides = { action = "log" }
      }
    },
  ]
}
