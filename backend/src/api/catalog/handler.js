export class CatalogHandler {
  constructor(service, validator) {
    this._service = service;
    this._validator = validator;

    this.getBootstrapHandler = this.getBootstrapHandler.bind(this);
    this.getAvailabilityHandler = this.getAvailabilityHandler.bind(this);
    this.postQuoteHandler = this.postQuoteHandler.bind(this);
    this.patchItemActiveHandler = this.patchItemActiveHandler.bind(this);
    this.putItemHandler = this.putItemHandler.bind(this);
  }

  async getBootstrapHandler(req, res) {
    const data = await this._service.getBootstrap(req.user);
    res.json(data);
  }

  async getAvailabilityHandler(req, res) {
    const query = this._validator.validateAvailabilityQuery(req.query);
    const data = await this._service.getAvailability({...query,exclude:["admin","cashier"].includes(req.user?.role)?query.exclude:null});
    res.json(data);
  }

  async postQuoteHandler(req, res) {
    const payload = this._validator.validateQuotePayload(req.body);
    const quote = await this._service.getQuote({...payload,exclude_id:["admin","cashier"].includes(req.user?.role)?payload.exclude_id:null});
    res.json(quote);
  }

  async patchItemActiveHandler(req,res) {res.json(await this._service.setActive(req.params.id,req.body?.active));}

  async putItemHandler(req, res) {
    const payload = this._validator.validateItemUpsertPayload(req.body);
    const savedItem = await this._service.upsertItem(payload);
    res.json({ item: savedItem });
  }
}

