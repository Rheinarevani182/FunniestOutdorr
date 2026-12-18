export class BookingsHandler {
  constructor(service, validator) {
    this._service = service;
    this._validator = validator;

    this.getBookingsHandler = this.getBookingsHandler.bind(this);
    this.getMyBookingsHandler = this.getMyBookingsHandler.bind(this);
    this.getBookingByIdHandler = this.getBookingByIdHandler.bind(this);
    this.postBookingHandler = this.postBookingHandler.bind(this);
    this.patchBookingHandler = this.patchBookingHandler.bind(this);
    this.postPaymentHandler = this.postPaymentHandler.bind(this);
    this.patchOverdueHandler = this.patchOverdueHandler.bind(this);
    this.postReturnHandler = this.postReturnHandler.bind(this);
    this.getPublicBookingByTokenHandler = this.getPublicBookingByTokenHandler.bind(this);
    this.getPublicInvoiceByTokenHandler = this.getPublicInvoiceByTokenHandler.bind(this);
  }

  async getBookingsHandler(_req, res) {
    const bookings = await this._service.listStaffBookings();
    res.json({ bookings });
  }

  async getMyBookingsHandler(req, res) {
    const bookings = await this._service.listCustomerBookings(req.user.id);
    res.json({ bookings });
  }

  async getBookingByIdHandler(req, res) {
    const booking = await this._service.getBookingDetail(req.params.id);
    res.json({ booking });
  }

  async postBookingHandler(req, res) {
    const payload = this._validator.validateCreateBookingPayload(req.body);
    const created = await this._service.createBooking(payload, req.user);
    res.status(201).json(created);
  }

  async patchBookingHandler(req, res) {
    const payload = this._validator.validatePatchBookingPayload(req.body);
    const updated = await this._service.updateBooking(req.params.id, payload, req.user);
    res.json({ booking: updated });
  }

  async postPaymentHandler(req, res) {
    const payload = this._validator.validatePaymentPayload(req.body);
    const updated = await this._service.recordPayment(req.params.id, payload, req.user);
    res.json({ booking: updated });
  }

  async patchOverdueHandler(req,res) {const updated=await this._service.classifyOverdue(req.params.id,req.body,req.user);res.json({booking:updated});}

  async postReturnHandler(req, res) {
    const payload = this._validator.validateReturnPayload(req.body);
    const updated = await this._service.processReturn(req.params.id, payload, req.user);
    res.json({ booking: updated });
  }

  async getPublicBookingByTokenHandler(req, res) {
    const data = await this._service.getPublicBookingByToken(
      req.params.token,
      "Tautan reservasi tidak ditemukan.",
    );
    const isStaff = ["admin", "cashier"].includes(req.user?.role);
    if (!isStaff) {
      const digits = String(data.booking?.phone || "").replace(/\D/g, "");
      const expected = digits.slice(-4);
      const pin = String(req.query.pin || "").replace(/\D/g, "");
      if (expected && pin !== expected) {
        return res.status(403).json({
          error: pin
            ? "4 digit terakhir nomor WhatsApp tidak cocok."
            : "Masukkan 4 digit terakhir nomor WhatsApp untuk membuka detail reservasi.",
          requirePin: true,
        });
      }
    }
    res.json(data);
  }

  async getPublicInvoiceByTokenHandler(req, res) {
    const data = await this._service.getPublicBookingByToken(
      req.params.token,
      "Nota digital tidak ditemukan.",
    );
    res.json(data);
  }
}

