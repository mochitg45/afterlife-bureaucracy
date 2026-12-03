import { describe, expect, it } from 'vitest';
import { createInitialState } from './state';
import { content } from '../data';
import { applyPurchase } from './entitlements';
import { globalMult } from './economy';
import { PET_BUNDLES, bundleOnOffer, equipPremium, grantPremium, onSale, petBundle, petOnDuty, premiumDef, premiumEventMult, premiumGlobalMult, premiumIdsForProduct, premiumOnDuty } from './premium';
import Decimal from 'break_infinity.js';

const fresh = () => createInitialState({ wall: 0, mono: 0 }, content);

describe('premium staff', () => {
  it('the Cerberus bundle grants Cerberus on duty plus 300 vouchers', () => {
    const s = fresh();
    const out = applyPurchase(s, content, 'cerberus_bundle', 0, new Decimal(0));
    expect(out.entitlements.premium).toEqual(['cerberus']);
    expect(premiumOnDuty(out)?.id).toBe('cerberus');
    expect(out.vouchers).toBe(s.vouchers + 300);
  });
  it('gives +25% to everything only while on duty', () => {
    const s = grantPremium(fresh(), ['cerberus']);
    expect(premiumGlobalMult(s)).toBeCloseTo(1.25);
    expect(globalMult(s, content, 0).div(globalMult(fresh(), content, 0)).toNumber()).toBeCloseTo(1.25);
    const off = equipPremium(s, null);
    expect(premiumGlobalMult(off)).toBe(1);
    expect(premiumOnDuty(equipPremium(off, 'cerberus'))?.id).toBe('cerberus');
  });
  it('the pet fills its own slot next to Cerberus: +15% on top, and x2 event currency', () => {
    const s = grantPremium(grantPremium(fresh(), ['cerberus']), ['pumpkat']);
    expect(premiumOnDuty(s)?.id).toBe('cerberus');
    expect(petOnDuty(s)?.id).toBe('pumpkat');
    expect(premiumGlobalMult(s)).toBeCloseTo(1.25 * 1.15);
    expect(premiumEventMult(s)).toBe(2);
    // A pet can't take the premium slot, and the pet slot empties on its own.
    expect(equipPremium(s, 'pumpkat', 'premium')).toBe(s);
    expect(premiumEventMult(equipPremium(s, null, 'pet'))).toBe(1);
  });
  it('the pet is on sale only while Halloween runs', () => {
    const pet = premiumDef('pumpkat')!;
    expect(onSale(pet, 'halloween')).toBe(true);
    expect(onSale(pet, 'christmas')).toBe(false);
    expect(onSale(pet, null)).toBe(false);
    expect(onSale(premiumDef('cerberus')!, null)).toBe(true);
  });
  it('the Christmas pet is on sale only during Holiday Overtime and shares the one pet slot', () => {
    const pup = premiumDef('jinglepup')!;
    expect(pup.slot).toBe('pet');
    expect(onSale(pup, 'christmas')).toBe(true);
    expect(onSale(pup, 'halloween')).toBe(false);
    expect(onSale(pup, null)).toBe(false);
    const both = grantPremium(grantPremium(fresh(), ['pumpkat']), ['jinglepup']);
    // The pet already on duty stays; the new one waits in the collection until swapped in.
    expect(petOnDuty(both)?.id).toBe('pumpkat');
    expect(petOnDuty(equipPremium(both, 'jinglepup', 'pet'))?.id).toBe('jinglepup');
    expect(premiumEventMult(equipPremium(both, 'jinglepup', 'pet'))).toBe(1);
    expect(premiumGlobalMult(equipPremium(both, 'jinglepup', 'pet'))).toBeCloseTo(1.2);
  });
  it('the reindeer is the second Christmas pet, also on sale only during Holiday Overtime', () => {
    const fawn = premiumDef('snowfawn')!;
    expect(fawn.slot).toBe('pet');
    expect(onSale(fawn, 'christmas')).toBe(true);
    expect(onSale(fawn, 'halloween')).toBe(false);
    expect(petOnDuty(grantPremium(fresh(), ['snowfawn']))?.id).toBe('snowfawn');
    expect(premiumEventMult(grantPremium(fresh(), ['snowfawn']))).toBe(3);
    expect(premiumGlobalMult(grantPremium(fresh(), ['snowfawn']))).toBeCloseTo(1.05);
  });
  it('Sparkler is the New Year pet: +12% souls and x2 event currency, on sale only during Fiscal New Year', () => {
    const owl = premiumDef('sparkler')!;
    expect(owl).toMatchObject({ slot: 'pet', globalMult: 0.12, eventMult: 2, saleEvent: 'newyear' });
    expect(onSale(owl, 'newyear')).toBe(true);
    expect(onSale(owl, 'christmas')).toBe(false);
    expect(onSale(owl, null)).toBe(false);
    const s = grantPremium(fresh(), ['sparkler']);
    expect(petOnDuty(s)?.id).toBe('sparkler');
    expect(premiumGlobalMult(s)).toBeCloseTo(1.12);
    expect(premiumEventMult(s)).toBe(2);
    expect(applyPurchase(fresh(), content, 'sparkler_bundle', 0, new Decimal(0)).entitlements.premium).toEqual(['sparkler']);
  });
  it('the Christmas bundle grants both Christmas pets plus 500 holiday vouchers', () => {
    const s = fresh();
    const out = applyPurchase(s, content, 'christmas_bundle', 0, new Decimal(0));
    expect(out.entitlements.premium).toEqual(['jinglepup', 'snowfawn']);
    expect(petOnDuty(out)?.id).toBe('jinglepup');
    expect(out.eventVouchers.special).toBe(s.eventVouchers.special + 500);
    expect(out.eventVouchers.weekly).toBe(s.eventVouchers.weekly);
    expect(out.vouchers).toBe(s.vouchers);
  });
  it('the Christmas bundle still pays the missing pet and the vouchers to an owner of one pet', () => {
    const one = grantPremium(fresh(), ['snowfawn']);
    const out = applyPurchase(one, content, 'christmas_bundle', 0, new Decimal(0));
    expect([...(out.entitlements.premium ?? [])].sort()).toEqual(['jinglepup', 'snowfawn']);
    expect(petOnDuty(out)?.id).toBe('snowfawn');
    expect(out.eventVouchers.special).toBe(one.eventVouchers.special + 500);
  });
  it('the New Year bundle grants Sparkler plus 300 holiday vouchers', () => {
    const s = fresh();
    const out = applyPurchase(s, content, 'newyear_bundle', 0, new Decimal(0));
    expect(out.entitlements.premium).toEqual(['sparkler']);
    expect(out.eventVouchers.special).toBe(s.eventVouchers.special + 300);
  });
  it('a bundle is on offer only during its event and until every pet in it is owned', () => {
    const xmas = petBundle('christmas_bundle')!;
    const ny = petBundle('newyear_bundle')!;
    expect(bundleOnOffer(fresh(), xmas, 'christmas')).toBe(true);
    expect(bundleOnOffer(fresh(), xmas, 'newyear')).toBe(false);
    expect(bundleOnOffer(fresh(), xmas, null)).toBe(false);
    expect(bundleOnOffer(grantPremium(fresh(), ['jinglepup']), xmas, 'christmas')).toBe(true);
    expect(bundleOnOffer(grantPremium(fresh(), ['jinglepup', 'snowfawn']), xmas, 'christmas')).toBe(false);
    expect(bundleOnOffer(fresh(), ny, 'newyear')).toBe(true);
    expect(bundleOnOffer(grantPremium(fresh(), ['sparkler']), ny, 'newyear')).toBe(false);
  });
  it('maps every product to the premium ids it restores', () => {
    expect(premiumIdsForProduct('christmas_bundle')).toEqual(['jinglepup', 'snowfawn']);
    expect(premiumIdsForProduct('newyear_bundle')).toEqual(['sparkler']);
    expect(premiumIdsForProduct('cerberus_bundle')).toEqual(['cerberus']);
    expect(premiumIdsForProduct('remove_ads')).toEqual([]);
    for (const b of PET_BUNDLES) for (const id of b.pets) expect(premiumDef(id)?.saleEvent).toBe(b.saleEvent);
  });
  it('cannot put on duty a premium staff the player does not own', () => {
    const s = fresh();
    expect(equipPremium(s, 'cerberus')).toBe(s);
    expect(premiumGlobalMult(s)).toBe(1);
  });
});
