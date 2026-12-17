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

  const parseFloorNum = (val: any): number => {
    if (val === undefined || val === null || val === '') return 0;
    const s = String(val).trim().toLowerCase();
    if (s === 'ground' || s === 'begane grond' || s === 'bg') return 0;
    const n = parseInt(s, 10);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  };

  const rawVol = watch('relocation.totalVolume') ?? watch('totalVolume') ?? watch('volume') ?? volumeM3;
  const formVolume = Number(rawVol) || 0;
  const formCrew = Number(watch('relocation.numberOfMovers') || watch('crew') || watch('movers') || 2);
  const formTruck = String(watch('truck') || 'bak');
  const formTrucksCount = Number(watch('trucksCount') || 1);
  const rawRelocHours = Number(watch('relocation.travelTime') || 0);
  const formRouteMin = Number(rawRelocHours > 0 ? Math.round(rawRelocHours * 60) : (watch('travelTime') || routeMinutes || 0));
  const formRouteKm = Number(watch('relocation.distance') || watch('distance') || routeKm || 0);
  const routeStatus = String(watch('relocation.routeStatus') || '');
  const routeIncludesDetour = Boolean(watch('relocation.routeIncludesDetour'));
  const directDistKm = Number(watch('relocation.directDistanceKm') || 0);
  const directDurMin = Number(watch('relocation.directDurationMinutes') || 0);
  const rawCustType = String(watch('customerType') || watch('customerDetails.customerType') || '').toLowerCase();
  const formProfile = rawCustType === 'business' || rawCustType === 'zakelijk' ? 'zak' : 'part';

  const loadFloor = parseFloorNum(watch('load.floor') ?? watch('loadingFloor') ?? watch('fromAddress.floor'));
  const loadLift = Boolean(watch('load.hasElevator') ?? watch('loadingLift') ?? watch('fromAddress.elevator'));
  const loadLoop = Number(watch('load.walkingDistance') ?? watch('loadingWalkingDistance') ?? watch('fromAddress.walkingDistance') ?? watch('load.distanceToLift') ?? 0);
  const loadParkeer = Boolean(watch('load.parkingDifficult') || watch('load.placingSigns') || watch('load.applyForPermit') || watch('loadingParking') || watch('fromAddress.parking'));
  const loadSmal = Boolean(watch('load.narrowStairs') ?? watch('loadingNarrow') ?? watch('fromAddress.narrow'));

  const unloadFloor = parseFloorNum(watch('unload.floor') ?? watch('unloadingFloor') ?? watch('toAddress.floor'));
  const unloadLift = Boolean(watch('unload.hasElevator') ?? watch('unloadingLift') ?? watch('toAddress.elevator'));
  const unloadLoop = Number(watch('unload.walkingDistance') ?? watch('unloadingWalkingDistance') ?? watch('toAddress.walkingDistance') ?? watch('unload.distanceToLift') ?? 0);
  const unloadParkeer = Boolean(watch('unload.parkingDifficult') || watch('unload.placingSigns') || watch('unload.applyForPermit') || watch('unloadingParking') || watch('toAddress.parking'));
  const unloadSmal = Boolean(watch('unload.narrowStairs') ?? watch('unloadingNarrow') ?? watch('toAddress.narrow'));
  const rawExtraStops = watch('extraStops');
  const extraStopsList = Array.isArray(rawExtraStops)
    ? rawExtraStops.map((st: any) => ({
        naam: [st?.postcode, st?.city].filter(Boolean).join(' ') || st?.naam || 'Extra Stop',
        soort: st?.type === 'load' || st?.soort === 'laad' ? 'laad' : 'los',
        m3: Number(st?.m3 || 0),
        trap: parseFloorNum(st?.floor ?? st?.trap),
        lift: st?.hasElevator ? 'inpandig' : (st?.lift || 'geen'),
        loop: Number(st?.walkingDistance ?? st?.loop ?? 0),
        parkeer: Boolean(st?.parkingDifficult || st?.parkeer),
        smal: Boolean(st?.narrowStairs || st?.smal),
        omrij_min: Number(st?.detourMinutes ?? st?.detour_min ?? st?.omrij_min ?? 0),
        omrij_km: Number(st?.detourKm ?? st?.detour_km ?? st?.omrij_km ?? 0),
        kosten: Number(st?.costs ?? st?.kosten ?? 0),
      }))
    : [];
  const baseRouteMin = (routeIncludesDetour && extraStopsList.length > 0 && directDurMin > 0)
    ? directDurMin
    : formRouteMin;
  const baseRouteKm = (routeIncludesDetour && extraStopsList.length > 0 && directDistKm > 0)
    ? directDistKm
    : formRouteKm;

  const rawSpecials = watch('specials');
  const specialsList = Array.isArray(rawSpecials)
    ? rawSpecials
        .filter((s: any) => s?.id && Number(s?.n) > 0)
        .map((s: any) => ({ id: String(s.id), n: Number(s.n) }))
    : [];

  const loadWindowFrom = String(watch('venster.laden.van') || '');
  const loadWindowTo = String(watch('venster.laden.tot') || '');
  const unloadWindowFrom = String(watch('venster.lossen.van') || '');
  const unloadWindowTo = String(watch('venster.lossen.tot') || '');
  const dayWindowFrom = String(watch('venster.dag.van') || '');
  const dayWindowTo = String(watch('venster.dag.tot') || '');
  const overnightMode = String(watch('overnachten') || 'auto');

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
  const [showInternalSources, setShowInternalSources] = useState<boolean>(false);
  const debounceTimer = useRef<any>(null);

  useEffect(() => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);

    debounceTimer.current = setTimeout(async () => {
      if (routeStatus === 'ROUTE_ERROR' && formRouteKm <= 0) {
        const routeErrMsg = 'Route calculation failed. Please retry "Calculate Distance & Time" or enter distance manually to compute Engine v3 pricing.';
        setCalcData(null);
        setAdviceData(null);
        onEngineV3Calculated?.(null);
        setErrorMsg(routeErrMsg);
        setValue('pricingJobError', routeErrMsg, { shouldDirty: false });
        setLoading(false);
        return;
      }
      if (formVolume <= 0 || formCrew < 1) {
        setCalcData(null);
        setAdviceData(null);
        onEngineV3Calculated?.(null);
        setErrorMsg(formVolume <= 0 ? 'Volume must be greater than 0 m³ to calculate Engine v3 estimate.' : 'Crew must be at least 1.');
        setLoading(false);
        return;
      }
      setLoading(true);
      setErrorMsg('');

      const jobPayload = {
        m3: formVolume,
        ploeg: Math.max(1, Math.round(formCrew)),
        wagen: formTruck || 'bak',
        wagens: Math.max(1, Math.round(formTrucksCount)),
        route_min: Math.max(0, baseRouteMin),
        route_km: Math.max(0, baseRouteKm),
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
        stops: extraStopsList,
        extra_stops: 0,
        specials: specialsList,
        overnachten: overnightMode,
        venster: {
          laden: { van: loadWindowFrom, tot: loadWindowTo },
          lossen: { van: unloadWindowFrom, tot: unloadWindowTo },
          dag: { van: dayWindowFrom, tot: dayWindowTo },
        },
      };

      setValue('pricingJob', jobPayload, { shouldDirty: false });
      setValue('pricingJobError', '', { shouldDirty: false });

      try {
        const [calcRes, advRes] = await Promise.all([
          axios.post(`${apiPath}/api/pricing-v3/calculate`, { job: jobPayload }),
          axios.post(`${apiPath}/api/pricing-v3/advise`, { job: jobPayload }),
        ]);
        if (calcRes.data?.calculation) {
          setCalcData(calcRes.data.calculation);
          onEngineV3Calculated?.(calcRes.data.calculation);
        }
        if (advRes.data?.advice) {
          setAdviceData(advRes.data.advice);
        }
      } catch (err: any) {
        const msg = err?.response?.data?.message || 'Unable to compute Engine v3 preview';
        setCalcData(null);
        setAdviceData(null);
        onEngineV3Calculated?.(null);
        setErrorMsg(msg);
        if (err?.response?.status === 400) {
          setValue('pricingJobError', msg, { shouldDirty: false });
        }
      } finally {
        setLoading(false);
      }
    }, 450);

    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, [
    formVolume, formCrew, formTruck, formTrucksCount, baseRouteMin, baseRouteKm, routeStatus, formRouteKm, formProfile,
    loadFloor, loadLift, loadLoop, loadParkeer, loadSmal,
    unloadFloor, unloadLift, unloadLoop, unloadParkeer, unloadSmal,
    packBoxes, unpackBoxes, liftEnabled, liftHours, insuredVal, certEnabled, timingType, isRush, landVan, landNaar,
    loadWindowFrom, loadWindowTo, unloadWindowFrom, unloadWindowTo, dayWindowFrom, dayWindowTo, overnightMode,
    JSON.stringify(extraStopsList),
    JSON.stringify(specialsList),
  ]);

  const handleApplyRecommended = () => {
    if (!adviceData) return;
    setValue('relocation.numberOfMovers', adviceData.crew, { shouldDirty: true });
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
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-mono font-semibold text-slate-700">
              v{calcData.settings_version || calcData.raw?.settingsVersion || 3}
            </span>
            <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-semibold text-indigo-800">
              VAT: {calcData.vat_treatment?.toUpperCase()} ({Math.round((calcData.vat_rate || 0) * 100)}%)
            </span>
          </div>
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
            <div className="mt-0.5 font-mono text-[10px] text-indigo-600">
              {calcData.amount_sources?.vastShow?.sourceKey || 'comm.marge'} (v{calcData.amount_sources?.vastShow?.version || calcData.settings_version || 3})
            </div>
          </div>

          <div className="rounded-lg bg-white p-3 border border-gray-100">
            <div className="text-xs text-gray-500">Hourly Indication</div>
            <div className="text-lg font-bold text-gray-900">€{calcData.hourly_indication_shown}</div>
            <div className="text-[11px] text-gray-400">Min 3h floor applied</div>
            <div className="mt-0.5 font-mono text-[10px] text-indigo-600">
              {calcData.amount_sources?.uurShow?.sourceKey || 'tarief.verhuizer_modus'} (v{calcData.amount_sources?.uurShow?.version || calcData.settings_version || 3})
            </div>
          </div>

          <div className="rounded-lg bg-white p-3 border border-gray-100">
            <div className="text-xs text-gray-500">Cost Price (Ex VAT)</div>
            <div className="text-lg font-bold text-gray-900">€{calcData.cost_price_excl_vat}</div>
            <div className="text-[11px] text-gray-400">Incl. 1% damage reserve</div>
            <div className="mt-0.5 font-mono text-[10px] text-indigo-600">
              {calcData.amount_sources?.kost?.sourceKey || 'arbeid.loon'} (v{calcData.amount_sources?.kost?.version || calcData.settings_version || 3})
            </div>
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

      {calcData && Array.isArray(calcData.internal_breakdown) && calcData.internal_breakdown.length > 0 && (
        <div className="mt-3 rounded-lg border border-indigo-100 bg-white p-2.5">
          <button
            type="button"
            onClick={() => setShowInternalSources((prev) => !prev)}
            className="flex w-full items-center justify-between text-xs font-semibold text-indigo-700 hover:text-indigo-900"
          >
            <span>
              Internal Calculation Breakdown &amp; Sources ({calcData.internal_breakdown.length} amounts • v{calcData.settings_version || 3})
            </span>
            <span>{showInternalSources ? 'Hide' : 'Show'}</span>
          </button>
          {showInternalSources && (
            <div className="mt-2 max-h-56 overflow-y-auto overflow-x-auto">
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="border-b border-gray-200 uppercase text-gray-500">
                    <th className="py-1.5 pr-2">Component</th>
                    <th className="py-1.5 pr-2 text-right">Amount</th>
                    <th className="py-1.5 pr-2 text-right">Selling</th>
                    <th className="py-1.5 pr-2">Source Key</th>
                    <th className="py-1.5 text-right">Version</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {calcData.internal_breakdown.map((row: any) => (
                    <tr key={row.id}>
                      <td className="py-1 pr-2 font-medium text-gray-800">{row.label}</td>
                      <td className="py-1 pr-2 text-right font-mono text-gray-700">€{Number(row.amount || 0).toFixed(2)}</td>
                      <td className="py-1 pr-2 text-right font-mono text-gray-700">€{Number(row.sellingAmount || 0).toFixed(2)}</td>
                      <td className="py-1 pr-2 font-mono text-indigo-700">{row.sourceKey}</td>
                      <td className="py-1 text-right font-mono text-gray-600">{row.versionLabel || `v${row.version}`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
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
