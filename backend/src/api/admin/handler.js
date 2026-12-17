import { fetchDashboardSection } from "../../services/dashboardGateway.js";

export class AdminHandler {
  constructor(service, validator) {
    this._service = service;
    this._validator = validator;

    this.getAnalyticsHandler = this.getAnalyticsHandler.bind(this);
    this.getDashboardProxyHandler = this.getDashboardProxyHandler.bind(this);
    this.putSettingsHandler = this.putSettingsHandler.bind(this);
  }

  async getAnalyticsHandler(req, res) {
    const analytics = await this._service.getAnalytics({
      from: req.query.from,
      to: req.query.to,
      receiptKind:req.query.receiptKind, receiptPage:req.query.receiptPage, receiptExport:req.query.receiptExport,
    });
    res.json(analytics);
  }

  async getDashboardProxyHandler(req, res) {
    const result = await fetchDashboardSection(req.params.section, req.query);
    res.json(result);
  }

  async putSettingsHandler(req, res) {
    const payload = this._validator.validateSettingsPayload(req.body);
    const settings = await this._service.updateSettings(payload);
    res.json({ settings });
  }
}

