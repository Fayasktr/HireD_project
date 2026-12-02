import express from 'express';
import request from 'supertest';
import { describe,it,expect,vi } from 'vitest';
import { monthlyPayoutRouter } from '../../src/modules/admin-drivers/payouts/monthly-payout.routes.js';
const id='123e4567-e89b-42d3-a456-426614174000';
function setup() {
 const service={list:vi.fn().mockResolvedValue({items:[]}),detail:vi.fn().mockResolvedValue({driverId:id}),action:vi.fn().mockResolvedValue({status:'SETTLED'})};
 const app=express();app.use(express.json());
 app.use('/payouts',monthlyPayoutRouter(service as any,(req,res,next)=>{if(req.headers.authorization!=='test') {res.sendStatus(401);return;}res.locals.user={sub:id};next();}));
 app.use((err:any,_req:any,res:any,_next:any)=>res.status(err.statusCode??400).json({message:err.message}));
 return {app,service};
}
describe('monthly payout routes',()=>{
 it('requires authentication',async()=>{const {app,service}=setup();expect((await request(app).get('/payouts')).status).toBe(401);expect(service.list).not.toHaveBeenCalled();});
 it('parses list filters and pagination',async()=>{const {app,service}=setup();expect((await request(app).get('/payouts?month=2026-01&status=ON_HOLD&page=2').set('Authorization','test')).status).toBe(200);expect(service.list).toHaveBeenCalledWith(expect.objectContaining({month:'2026-01',status:'ON_HOLD',page:2}));});
 it('requires a valid period for detail',async()=>{const {app,service}=setup();expect((await request(app).get(`/payouts/${id}?month=2026-13`).set('Authorization','test')).status).toBe(400);expect(service.detail).not.toHaveBeenCalled();});
 it.each(['hold','settle'])('passes authenticated admin to %s',async(action)=>{const {app,service}=setup();expect((await request(app).post(`/payouts/${id}/${action}`).set('Authorization','test').send({month:'2026-01'})).status).toBe(200);expect(service.action).toHaveBeenCalledWith(id,'2026-01',id,action==='hold',undefined);});
 it('rejects client-supplied settlement amounts',async()=>{const {app,service}=setup();expect((await request(app).post(`/payouts/${id}/settle`).set('Authorization','test').send({month:'2026-01',amount:10})).status).toBe(400);expect(service.action).not.toHaveBeenCalled();});
});
