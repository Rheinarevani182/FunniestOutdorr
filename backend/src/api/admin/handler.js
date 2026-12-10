export class AdminHandler {
  constructor(service, validator) {
    this._service = service;
    this._validator = validator;

    this.getAnalyticsHandler = this.getAnalyticsHandler.bind(this);
    this.putSettingsHandler = this.putSettingsHandler.bind(this);
  }

  async getAnalyticsHandler(req, res) {
    const analytics = await this._service.getAnalytics({
      from: req.query.from,
      to: req.query.to,
    });
    res.json(analytics);
  }

  async putSettingsHandler(req, res) {
    const payload = this._validator.validateSettingsPayload(req.body);
    const settings = await this._service.updateSettings(payload);
    res.json({ settings });
  }
}

