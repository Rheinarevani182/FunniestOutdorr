export class CatalogHandler {
  constructor(service, validator) {
    this._service = service;
    this._validator = validator;

    this.getBootstrapHandler = this.getBootstrapHandler.bind(this);
    this.getAvailabilityHandler = this.getAvailabilityHandler.bind(this);
    this.postQuoteHandler = this.postQuoteHandler.bind(this);
    this.putItemHandler = this.putItemHandler.bind(this);
  }

  async getBootstrapHandler(req, res) {
    const data = await this._service.getBootstrap(req.user);
    res.json(data);
  }

  async getAvailabilityHandler(req, res) {
    const query = this._validator.validateAvailabilityQuery(req.query);
    const data = await this._service.getAvailability(query);
    res.json(data);
  }

  async postQuoteHandler(req, res) {
    const payload = this._validator.validateQuotePayload(req.body);
    const quote = await this._service.getQuote(payload);
    res.json(quote);
  }

  async putItemHandler(req, res) {
    const payload = this._validator.validateItemUpsertPayload(req.body);
    const savedItem = await this._service.upsertItem(payload);
    res.json({ item: savedItem });
  }
}

