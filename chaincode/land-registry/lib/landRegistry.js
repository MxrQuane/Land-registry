'use strict';
const { Contract } = require('fabric-contract-api');

const REGISTRY = 'Org1MSP';          // land registry
const NOTARY_BANK = 'Org2MSP';       // notaries + banks

class LandRegistry extends Contract {
    _require(ctx, msp) {
        if (ctx.clientIdentity.getMSPID() !== msp) {
            throw new Error(`Only ${msp} can do this`);
        }
    }

    async _get(ctx, id) {
        const data = await ctx.stub.getState(id);
        if (!data || data.length === 0) throw new Error(`Parcel ${id} does not exist`);
        return JSON.parse(data.toString());
    }

    async _put(ctx, parcel) {
        const json = JSON.stringify(parcel);
        await ctx.stub.putState(parcel.parcelId, Buffer.from(json));
        return json;
    }

    _status(parcel, expected) {
        if (parcel.status !== expected) {
            throw new Error(`Parcel ${parcel.parcelId} is ${parcel.status}, expected ${expected}`);
        }
    }

    async RegisterParcel(ctx, parcelId, ownerId, areaM2, deedHash) {
        this._require(ctx, REGISTRY);
        const existing = await ctx.stub.getState(parcelId);
        if (existing && existing.length > 0) throw new Error(`Parcel ${parcelId} already exists`);
        const area = Number(areaM2);
        if (!(area > 0)) throw new Error('Area must be a positive number');
        return this._put(ctx, {
            parcelId, ownerId, areaM2: area, deedHash,
            mortgageBank: '', pendingBuyer: '', status: 'REGISTERED',
        });
    }

    async ReadParcel(ctx, parcelId) {
        return JSON.stringify(await this._get(ctx, parcelId));
    }

    async UpdateDeed(ctx, parcelId, deedHash) {
        this._require(ctx, REGISTRY);
        const p = await this._get(ctx, parcelId);
        p.deedHash = deedHash;
        return this._put(ctx, p);
    }

    async RequestSale(ctx, parcelId, buyerId) {
        this._require(ctx, REGISTRY);
        const p = await this._get(ctx, parcelId);
        this._status(p, 'REGISTERED');   // business rule: encumbered parcels are refused here
        p.pendingBuyer = buyerId;
        p.status = 'SALE_PENDING';
        return this._put(ctx, p);
    }

    async ApproveSale(ctx, parcelId) {
        this._require(ctx, NOTARY_BANK);
        const p = await this._get(ctx, parcelId);
        this._status(p, 'SALE_PENDING');
        p.ownerId = p.pendingBuyer;
        p.pendingBuyer = '';
        p.status = 'TRANSFERRED';
        return this._put(ctx, p);
    }

    async Encumber(ctx, parcelId, bank) {
        this._require(ctx, NOTARY_BANK);
        const p = await this._get(ctx, parcelId);
        this._status(p, 'REGISTERED');
        p.mortgageBank = bank;
        p.status = 'ENCUMBERED';
        return this._put(ctx, p);
    }

    async Release(ctx, parcelId) {
        this._require(ctx, NOTARY_BANK);
        const p = await this._get(ctx, parcelId);
        this._status(p, 'ENCUMBERED');
        p.mortgageBank = '';
        p.status = 'REGISTERED';
        return this._put(ctx, p);
    }

    async GetHistory(ctx, parcelId) {
        const iterator = await ctx.stub.getHistoryForKey(parcelId);
        const history = [];
        let res = await iterator.next();
        while (!res.done) {
            const { txId, value, isDelete } = res.value;
            history.push({ txId, isDelete, record: isDelete ? null : JSON.parse(value.toString()) });
            res = await iterator.next();
        }
        await iterator.close();
        return JSON.stringify(history);
    }
}

module.exports = LandRegistry;
