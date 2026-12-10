import {
  clearSessionCookie,
  setSessionCookie,
  signSessionToken,
} from "../../middleware/auth.js";

export class AuthHandler {
  constructor(service, validator) {
    this._service = service;
    this._validator = validator;

    this.postRegisterHandler = this.postRegisterHandler.bind(this);
    this.postLoginHandler = this.postLoginHandler.bind(this);
    this.postLogoutHandler = this.postLogoutHandler.bind(this);
    this.postStaffUserHandler = this.postStaffUserHandler.bind(this);
    this.postChangePasswordHandler = this.postChangePasswordHandler.bind(this);
  }

  async postRegisterHandler(req, res) {
    const payload = this._validator.validateRegisterPayload(req.body);
    const user = await this._service.registerCustomer(payload);
    setSessionCookie(res, signSessionToken(user));
    res.status(201).json(user);
  }

  async postLoginHandler(req, res) {
    const payload = this._validator.validateLoginPayload(req.body);
    const user = await this._service.verifyUserCredential(payload);
    if(!["admin","cashier"].includes(user.role))return res.status(403).json({error:"Login khusus staf."});
    setSessionCookie(res, signSessionToken(user));
    res.json(user);
  }

  postLogoutHandler(_req, res) {
    clearSessionCookie(res);
    res.json({ ok: true });
  }

  async postStaffUserHandler(req, res) {
    const payload = this._validator.validateCreateStaffPayload(req.body);
    const user = await this._service.createStaffUser(payload);
    res.status(201).json(user);
  }

  async postChangePasswordHandler(req, res) {
    const payload = this._validator.validateChangePasswordPayload(req.body);
    const result = await this._service.changePassword(req.user.id, payload);
    res.json(result);
  }
}

