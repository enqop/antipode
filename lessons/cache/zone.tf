# Settings of quieto.example, as a file.
resource "cloudflare_ruleset" "cache" {
  zone_id = var.zone_id
  name    = "What may be kept"
  kind    = "zone"
  phase   = "http_request_cache_settings"

  rules = [{
    description = "Photos"
    expression  = "starts_with(http.request.uri.path, \"/pictures\")"
    action      = "set_cache_settings"
    action_parameters = {
      cache    = true
      edge_ttl = { mode = "override_origin", default = 86400 }
    }
  }]
}
