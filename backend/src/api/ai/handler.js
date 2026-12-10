export class AiHandler {
  constructor(service, validator) {
    this._service = service;
    this._validator = validator;

    this.postSearchHandler = this.postSearchHandler.bind(this);
    this.postRecommendHandler = this.postRecommendHandler.bind(this);
    this.postAdviseHandler = this.postAdviseHandler.bind(this);
    this.postChatHandler = this.postChatHandler.bind(this);
    this.getHistoryHandler = this.getHistoryHandler.bind(this);
  }

  async postSearchHandler(req, res) {
    const payload = this._validator.validateSearchPayload(req.body);
    const result = await this._service.searchCatalog(payload.query, req.user?.id || null);
    res.json(result);
  }

  async postRecommendHandler(req, res) {
    const payload = this._validator.validateRecommendPayload(req.body);
    const result = await this._service.recommendGear(
      payload.item_ids,
      payload.limit,
      req.user?.id || null,
    );
    res.json(result);
  }

  async postAdviseHandler(req, res) {
    const payload = this._validator.validateAdvisePayload(req.body);
    const result = await this._service.adviseGear(payload, req.user?.id || null);
    res.json(result);
  }

  async postChatHandler(req, res) {
    const payload = this._validator.validateChatPayload(req.body);
    const result = await this._service.chatWithAssistant(payload, req.user?.id || null);
    res.json(result);
  }

  async getHistoryHandler(req, res) {
    const history = await this._service.getInferenceHistory({
      feature: req.query.feature,
      limit: req.query.limit,
    });
    res.json({ history });
  }
}

