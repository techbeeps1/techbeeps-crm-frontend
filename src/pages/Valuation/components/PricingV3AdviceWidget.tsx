import React, { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import { useFormContext } from 'react-hook-form';
import { apiPath } from '../../../../apiPath';
import { MdAutoAwesome, MdWarning, MdCheckCircle, MdLocalShipping, MdPeople } from 'react-icons/md';

interface PricingV3AdviceWidgetProps {
  volumeM3?: number;
  routeMinutes?: number;
  routeKm?: number;
  isMovingLiftSelected?: boolean;
  onEngineV3Calculated?: (calcData: any) => void;
}

const PricingV3AdviceWidget: React.FC<PricingV3AdviceWidgetProps> = ({
  volumeM3,
  routeMinutes,
  routeKm,
  isMovingLiftSelected,
  onEngineV3Calculated,
}) => {
  const { watch, setValue } = useFormContext() as any;

  const formVolume = Number(watch('totalVolume') || watch('volume') || volumeM3 || 12);
  const formCrew = Number(watch('crew') || watch('movers') || 2);
  const formTruck = String(watch('truck') || 'bak');
  const formTrucksCount = Number(watch('trucksCount') || 1);
  const formRouteMin = Number(watch('travelTime') || routeMinutes || 45);
  const formRouteKm = Number(watch('distance') || routeKm || 30);
  const formProfile = String(watch('customerType') === 'business' ? 'zak' : 'part');

  const loadFloor = Number(watch('loadingFloor') || watch('fromAddress.floor') || 0);
  const loadLift = Boolean(watch('loadingLift') || watch('fromAddress.elevator'));
  const loadLoop = Number(watch('loadingWalkingDistance') || watch('fromAddress.walkingDistance') || 0);
  const loadParkeer = Boolean(watch('loadingParking') || watch('fromAddress.parking'));
  const loadSmal = Boolean(watch('loadingNarrow') || watch('fromAddress.narrow'));

  const unloadFloor = Number(watch('unloadingFloor') || watch('toAddress.floor') || 0);
  const unloadLift = Boolean(watch('unloadingLift') || watch('toAddress.elevator'));
  const unloadLoop = Number(watch('unloadingWalkingDistance') || watch('toAddress.walkingDistance') || 0);
  const unloadParkeer = Boolean(watch('unloadingParking') || watch('toAddress.parking'));
  const unloadSmal = Boolean(watch('unloadingNarrow') || watch('toAddress.narrow'));

  const packBoxes = Number(watch('packing.quantity') || 0);
  const unpackBoxes = Number(watch('unpacking.quantity') || 0);
  const liftHours = Number(watch('movingLift.quantity') || 2);
  const liftEnabled = Boolean(isMovingLiftSelected || watch('lift_inzet'));
  const insuredVal = Number(watch('insurance.amount') || 0);
  const certEnabled = Boolean(Number(watch('certificate.quantity') || 0) > 0);
  const timingType = String(watch('timingType') || 'doordeweeks');
  const isRush = Boolean(watch('isRush'));
  const landVan = String(watch('originCountryType') || 'nl');
  const landNaar = String(watch('destinationCountryType') || 'nl');

  const [calcData, setCalcData] = useState<any>(null);
  const [adviceData, setAdviceData] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const debounceTimer = useRef<any>(null);

  useEffect(() => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);

    debounceTimer.current = setTimeout(async () => {
      if (formVolume <= 0 || formCrew < 1) return;
      setLoading(true);
      setErrorMsg('');

      const jobPayload = {
        m3: formVolume,
        ploeg: Math.max(1, Math.round(formCrew)),
        wagen: formTruck || 'bak',
        wagens: Math.max(1, Math.round(formTrucksCount)),
        route_min: Math.max(0, formRouteMin),
        route_km: Math.max(0, formRouteKm),
        laad: {
          trap: loadFloor,
          lift: loadLift ? 'inpandig' : 'geen',
          loop: loadLoop,
          parkeer: loadParkeer,
          smal: loadSmal,
        },
        los: {
          trap: unloadFloor,
          lift: unloadLift ? 'inpandig' : 'geen',
          loop: unloadLoop,
          parkeer: unloadParkeer,
          smal: unloadSmal,
        },
        inpak: packBoxes,
        uitpak: unpackBoxes,
        lift_inzet: liftEnabled,
        lift_uren: liftEnabled ? Math.max(1, liftHours) : 0,
        verz_waarde: insuredVal,
        certificaat: certEnabled,
        tijdstip: timingType,
        spoed: isRush,
        land_van: landVan,
        land_naar: landNaar,
        profiel: formProfile,
        taxatie: 'video',
      };

      try {
        const [calcRes, advRes] = await Promise.all([
          axios.post(`${apiPath}/api/pricing-v3/calculate`, { job: jobPayload }),
          axios.post(`${apiPath}/api/pricing-v3/advise`, { job: jobPayload }),
        ]);
        if (calcRes.data?.calculation) {
          setCalcData(calcRes.data.calculation);
          setValue('pricingJob', jobPayload, { shouldDirty: false });
          onEngineV3Calculated?.(calcRes.data.calculation);
        }
        if (advRes.data?.advice) {
          setAdviceData(advRes.data.advice);
        }
      } catch (err: any) {
        setErrorMsg(err?.response?.data?.message || 'Unable to compute Engine v3 preview');
      } finally {
        setLoading(false);
      }
    }, 450);

    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, [
    formVolume, formCrew, formTruck, formTrucksCount, formRouteMin, formRouteKm, formProfile,
    loadFloor, loadLift, loadLoop, loadParkeer, loadSmal,
    unloadFloor, unloadLift, unloadLoop, unloadParkeer, unloadSmal,
    packBoxes, unpackBoxes, liftEnabled, liftHours, insuredVal, certEnabled, timingType, isRush, landVan, landNaar,
  ]);

  const handleApplyRecommended = () => {
    if (!adviceData) return;
    setValue('crew', adviceData.crew, { shouldDirty: true });
    setValue('movers', adviceData.crew, { shouldDirty: true });
    setValue('truck', adviceData.truck, { shouldDirty: true });
    setValue('trucksCount', adviceData.trucks, { shouldDirty: true });
  };

  return (
    <div className="my-4 rounded-xl border border-indigo-200 bg-gradient-to-br from-indigo-50/70 to-white p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MdAutoAwesome className="text-xl text-indigo-600" />
          <h3 className="text-sm font-bold text-gray-900">
            Pricing Engine v3 — Live Estimate &amp; Crew Advice
          </h3>
          {loading && <span className="text-xs text-indigo-600 animate-pulse">Calculating...</span>}
        </div>
        {calcData && (
          <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-semibold text-indigo-800">
            VAT: {calcData.vat_treatment?.toUpperCase()} ({Math.round((calcData.vat_rate || 0) * 100)}%)
          </span>
        )}
      </div>

      {errorMsg && (
        <div className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
          {errorMsg}
        </div>
      )}

      {calcData && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg bg-white p-3 border border-gray-100">
            <div className="text-xs text-gray-500">Fixed Price</div>
            <div className="text-lg font-bold text-gray-900">€{calcData.fixed_price_shown}</div>
            <div className="text-[11px] text-gray-400">Ex VAT: €{calcData.fixed_price_excl_vat}</div>
          </div>

          <div className="rounded-lg bg-white p-3 border border-gray-100">
            <div className="text-xs text-gray-500">Hourly Indication</div>
            <div className="text-lg font-bold text-gray-900">€{calcData.hourly_indication_shown}</div>
            <div className="text-[11px] text-gray-400">Min 3h floor applied</div>
          </div>

          <div className="rounded-lg bg-white p-3 border border-gray-100">
            <div className="text-xs text-gray-500">Cost Price (Ex VAT)</div>
            <div className="text-lg font-bold text-gray-900">€{calcData.cost_price_excl_vat}</div>
            <div className="text-[11px] text-gray-400">Incl. 1% damage reserve</div>
          </div>

          <div className="rounded-lg bg-white p-3 border border-gray-100">
            <div className="text-xs text-gray-500">Plan &amp; Duration</div>
            <div className="text-lg font-bold text-gray-900">
              {calcData.days}d {calcData.nights > 0 ? `/ ${calcData.nights}n` : ''}
            </div>
            <div className="text-[11px] text-gray-400">
              {calcData.crew} crew • {calcData.trucks}× {calcData.truck}
            </div>
          </div>
        </div>
      )}

      {/* Advice Card */}
      {adviceData && (
        <div className="mt-3 flex flex-col items-start justify-between gap-3 rounded-lg border border-green-200 bg-green-50/70 p-3 sm:flex-row sm:items-center">
          <div className="text-xs text-green-900">
            <div className="flex items-center gap-1.5 font-semibold">
              <MdCheckCircle className="text-base text-green-600" />
              Recommended Optimal Setup:
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-3 text-gray-700">
              <span className="inline-flex items-center gap-1">
                <MdLocalShipping /> {adviceData.trucks}× {adviceData.truck}
              </span>
              <span className="inline-flex items-center gap-1">
                <MdPeople /> {adviceData.crew} Movers
              </span>
              <span>
                {adviceData.days} day(s) • <strong>€{adviceData.fixed_price_shown}</strong>
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleApplyRecommended}
            className="shrink-0 rounded-lg bg-green-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-700"
          >
            Use Recommended
          </button>
        </div>
      )}

      {/* Warnings */}
      {calcData && Array.isArray(calcData.warnings) && calcData.warnings.length > 0 && (
        <div className="mt-3 space-y-1">
          {calcData.warnings.map((w: string, i: number) => (
            <div key={i} className="flex items-start gap-1.5 rounded bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">
              <MdWarning className="mt-0.5 shrink-0 text-amber-600" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default PricingV3AdviceWidget;
