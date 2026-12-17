import React, { useContext, useEffect, useRef, useState } from "react";
import { useFormContext, Controller } from "react-hook-form";
import { EmailContext } from "../../../EmailProvider/EmailContext";
import { getAvailableSettings } from "../../../utils/availableSettingsCache";
import axios from "axios";
import RelocationCalculation from "../InnerForm/RelocationCalculation";
import PackingCalculation from "../InnerForm/PackingCalculation";
import AssemblingCalculation from "../InnerForm/AssemblingCalculation";
import StorageCalculation from "../InnerForm/StorageCalculation";
import MaterialsCalculation from "../InnerForm/MaterialsCalculation";
import { formatCurrency } from "../../../utils/currencyUtil";
import { apiPath } from "../../../../apiPath";
import { resolveRatePrecedence } from "../../../utils/ratePrecedenceUtil";
import { convertToTimeFormat } from "../../../utils/timeUtil";
import { calculateLiftService, resolvePropertySurcharge } from "../../../utils/labourCalculator";
import { buildRouteCacheKey, RouteCalculationResult } from "../../../utils/routeCalculator";
import PricingV3AdviceWidget from "../components/PricingV3AdviceWidget";


const PriceCalculation: React.FC<any> = ({ rooms, selectedServices, data, packageData }) => {
    const { setValue, watch } = useFormContext() as any;
    const { settings } = useContext(EmailContext) as any;
    const [localSettings, setLocalSettings] = useState<any>(settings);
    const [totalSum, setTotalSum] = useState<any>(0)
    const [packingCharges, setPackingCharges] = useState<any>(0)
    const [unpackingCharges, setUnpackingCharges] = useState<any>(0)
    const [movingPackagesCharge, setMovingPackagesCharge] = useState<any>(0)
    const [insuranceCharge, setInsuranceCharge] = useState<any>(0)
    const [materialsCharge, setMaterialsCharge] = useState<any>(0)
    const [totalAssemblingCharge, setTotalAssemblingCharge] = useState<any>(0)
    const [totalDismantleCharge, setTotalDismantleCharge] = useState<any>(0)
    const [totalStorageCharge, setTotalStorageCharge] = useState<any>(0)
    const [certificateCharge, setCertificateCharge] = useState<any>(0)
    const [movingLiftCharges, setMovingLiftCharges] = useState<any>(0)
    const [totalPrice, setTotalPrice] = useState<any>(0);
    const [engineV3Price, setEngineV3Price] = useState<number | null>(null);
    const [useEngineV3Primary, setUseEngineV3Primary] = useState<boolean>(true);
    const [specialsCatalog, setSpecialsCatalog] = useState<any[]>([]);
    const priceAgreement = watch("priceAgree");
    const lastAddressKey = useRef<string>('');
    const routeRequestId = useRef<number>(0);

    useEffect(() => {
        let isMounted = true;
        getAvailableSettings()
            .then((res) => {
                if (isMounted && res.data?.standardPrice) {
                    setLocalSettings(res.data);
                }
            })
            .catch((err) => console.error("Error loading settings in PriceCalculation:", err));
        axios.get(`${apiPath}/api/pricing-v3/settings`)
            .then((res) => {
                const list = res.data?.settings?.specials;
                if (isMounted && Array.isArray(list)) {
                    setSpecialsCatalog(list);
                }
            })
            .catch((err) => console.warn("Could not load pricing-v3 specials catalog:", err));
        return () => {
            isMounted = false;
        };
    }, []);

    const activeSettings = localSettings?.standardPrice ? localSettings : settings;

    function filterFurnitureData(data: any) {
        if (!Array.isArray(data)) return [];
        return data.map((room: any) => {
            const filteredFurniture = Array.isArray(room.furnitureType)
                ? room.furnitureType.filter((furniture: any) => Number(furniture.quantity) > 0)
                : [];
            const furnitureVolume = Math.max(0, filteredFurniture.reduce((sum: any, furniture: any) => {
                return sum + ((Number(furniture.cubicMeter) || 0) * (Number(furniture.quantity) || 0));
            }, 0));

            const boxes = Array.isArray(room.inventoryItems)
                ? room.inventoryItems.filter((box: any) => Number(box.quantity) > 0)
                : [];
            const boxesVolume = Math.max(0, boxes.reduce((sum: any, box: any) => {
                return sum + ((Number(box.cubicMeter) || 0) * (Number(box.quantity) || 0));
            }, 0));

            const totalVolume = Math.max(0, furnitureVolume + boxesVolume);
            return {
                ...room,
                furnitureType: filteredFurniture,
                totalVolume
            };
        }).filter((room: any) => (room.furnitureType && room.furnitureType.length > 0) || (Array.isArray(room.inventoryItems) && room.inventoryItems.some((b: any) => Number(b.quantity) > 0)));
    }

    const [isCalculatingDistance, setIsCalculatingDistance] = useState(false);
    const [routeError, setRouteError] = useState<string | null>(null);
    const [missingRates, setMissingRates] = useState<string[]>([]);

    useEffect(() => {
        const filteredData = filterFurnitureData(rooms);
        const calculatedVolume = Math.max(0, filteredData.reduce((sum: any, room: any) => {
            return sum + (Number(room.totalVolume) || 0);
        }, 0));
        setValue('relocation.totalVolume', calculatedVolume <= 0.0001 ? '0.00' : calculatedVolume.toFixed(2));

        const missing: string[] = [];

        // UM-013 / A3.3: Rate source precedence: package rates -> features/standardPrice settings (no silent hardcoded defaults)
        const pkgCubic = packageData?.offers?.pricePerMeterCubic ?? packageData?.relocation?.pricePerMeterCubic;
        const globalCubic = activeSettings?.standardPrice?.pricePerMeterCubic;
        const curCubic = watch('relocation.pricePerMeterCubic');
        const resCubic = resolveRatePrecedence({
            currentValue: curCubic,
            packageValue: pkgCubic,
            globalDefaultValue: globalCubic,
            unit: priceAgreement === 'onhourly_basis' ? '€/hr' : '€/m³',
        });
        if (resCubic.isMissing) {
            missing.push('Price per m³');
        } else if (curCubic === undefined || curCubic === '' || Number(curCubic) === 0) {
            setValue('relocation.pricePerMeterCubic', resCubic.rate);
        }

        const pkgHourly = packageData?.offers?.pricePerHour ?? packageData?.relocation?.pricePerHour;
        const globalHourly = activeSettings?.standardPrice?.pricePerHour;
        const curHourly = watch('relocation.pricePerHour');
        const resHourly = resolveRatePrecedence({
            currentValue: curHourly,
            packageValue: pkgHourly,
            globalDefaultValue: globalHourly,
            unit: '€/hr',
        });
        if (resHourly.isMissing) {
            missing.push('Price per hour');
        } else if (curHourly === undefined || curHourly === '' || Number(curHourly) === 0) {
            setValue('relocation.pricePerHour', resHourly.rate);
        }

        const pkgKm = packageData?.offers?.pricePerKilometer ?? packageData?.relocation?.pricePerKilometer;
        const globalKm = activeSettings?.standardPrice?.pricePerKilometer;
        const curKm = watch('relocation.pricePerKilometer');
        const resKm = resolveRatePrecedence({
            currentValue: curKm,
            packageValue: pkgKm,
            globalDefaultValue: globalKm,
            unit: '€/km',
        });
        if (resKm.isMissing) {
            missing.push('Price per km');
        } else if (curKm === undefined || curKm === '' || Number(curKm) === 0) {
            setValue('relocation.pricePerKilometer', resKm.rate);
        }

        setMissingRates(missing);
    }, [rooms, activeSettings, packageData, setValue]);

    const buildAddressCandidates = (addr: any): string[] => {
        if (!addr) return [];
        const candidates: string[] = [];
        const street = (addr.street || '').trim();
        const houseNumber = (addr.houseNumber || '').trim();
        const addition = (addr.addition || '').trim();
        const postcode = (addr.postcode || '').trim();
        const city = (addr.city || '').trim();
        const country = (addr.country || '').trim();

        // 1. Full address
        const full = [street, houseNumber, addition, city, postcode, country].filter(Boolean).join(' ');
        if (full) candidates.push(full);

        // 2. Street + House Number + City + Country
        const streetCity = [street, houseNumber, city, country].filter(Boolean).join(' ');
        if (streetCity && !candidates.includes(streetCity)) candidates.push(streetCity);

        // 3. Postcode + City + Country
        const postCodeCity = [postcode, city, country].filter(Boolean).join(' ');
        if (postCodeCity && !candidates.includes(postCodeCity)) candidates.push(postCodeCity);

        // 4. City + Country
        const cityCountry = [city, country].filter(Boolean).join(' ');
        if (cityCountry && !candidates.includes(cityCountry)) candidates.push(cityCountry);

        return candidates;
    };

    const geocodeAddress = async (addr: any): Promise<[number, number] | null> => {
        if (!addr) return null;
        const street = (addr.street || '').trim();
        const houseNumber = (addr.houseNumber || '').trim();
        const addition = (addr.addition || '').trim();
        const postcode = (addr.postcode || '').trim();
        const city = (addr.city || '').trim();
        const country = (addr.country || '').trim();

        // 1. Structured Postal Code lookup (Pinpoints exact postal zone & eliminates wrong village with identical name)
        if (postcode) {
            try {
                const params = new URLSearchParams({ format: 'json', postalcode: postcode });
                if (country) params.append('country', country);
                if (city) params.append('city', city);
                const nomUrl = `https://nominatim.openstreetmap.org/search?${params.toString()}`;
                const res = await axios.get(nomUrl, {
                    timeout: 4000,
                    headers: { 'User-Agent': 'CRM-Valuation-App' },
                });
                if (Array.isArray(res.data) && res.data.length > 0) {
                    const lon = parseFloat(res.data[0].lon);
                    const lat = parseFloat(res.data[0].lat);
                    if (!isNaN(lon) && !isNaN(lat)) {
                        return [lon, lat];
                    }
                }
            } catch (e) {
                // proceed
            }
        }

        // 2. Clean comma-separated query via Nominatim
        const cleanParts = [street, houseNumber, addition, city, postcode, country]
            .filter(Boolean)
            .map((s) => String(s).trim())
            .filter((s) => s.length > 0 && s !== '0' && s !== 'undefined');

        if (cleanParts.length > 0) {
            try {
                const q = cleanParts.join(', ');
                const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=1`;
                const res = await axios.get(nomUrl, {
                    timeout: 4000,
                    headers: { 'User-Agent': 'CRM-Valuation-App' },
                });
                if (Array.isArray(res.data) && res.data.length > 0) {
                    const lon = parseFloat(res.data[0].lon);
                    const lat = parseFloat(res.data[0].lat);
                    if (!isNaN(lon) && !isNaN(lat)) {
                        return [lon, lat];
                    }
                }
            } catch (e) {
                // proceed
            }
        }

        // 3. Fallback candidates via Backend Proxy (OpenRouteService)
        const candidates = buildAddressCandidates(addr);
        for (const query of candidates) {
            try {
                const res = await axios.post(`${apiPath}/api/routing/geocode`, { query }, { timeout: 4000 });
                if (res.data?.success && Array.isArray(res.data.coords) && res.data.coords.length >= 2) {
                    return [res.data.coords[0], res.data.coords[1]]; // [lon, lat]
                }
            } catch (e) {
                // proceed
            }
        }
        return null;
    };

    const calculateRoute = async (
        startCoords: [number, number],
        endCoords: [number, number],
        waypoints: [number, number][] = [],
    ): Promise<RouteCalculationResult & { detourKm?: number; detourMinutes?: number; directDistanceKm?: number; directDurationMinutes?: number }> => {
        let backendError = '';

        // Tier 1: Backend Driving Directions Proxy (OpenRouteService + OSRM)
        try {
            const res = await axios.post(
                `${apiPath}/api/routing/directions`,
                { startCoords, endCoords, waypoints },
                { timeout: 8000 }
            );
            if (res.data?.success && typeof res.data.distanceKm === 'number') {
                return {
                    distanceKm: res.data.distanceKm,
                    durationHours: res.data.durationHours || 0,
                    detourKm: Number(res.data.detourKm || 0),
                    detourMinutes: Number(res.data.detourMinutes || 0),
                    directDistanceKm: res.data.directDistanceKm !== undefined ? Number(res.data.directDistanceKm) : res.data.distanceKm,
                    directDurationMinutes: res.data.directDurationMinutes !== undefined ? Number(res.data.directDurationMinutes) : Math.round((res.data.durationHours || 0) * 60),
                    source: res.data.source || 'ORS',
                    isFallback: Boolean(res.data.isFallback),
                    status: res.data.status || 'CONFIRMED_ROAD',
                };
            }
            backendError = res.data?.message || '';
        } catch (e: any) {
            backendError = e?.response?.data?.message || e?.message || '';
        }

        // Tier 2: Direct OSRM Routing
        try {
            const allPoints = [startCoords, ...waypoints, endCoords].map((c) => `${c[0]},${c[1]}`).join(';');
            const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${allPoints}?overview=false`;
            const res = await axios.get(osrmUrl, { timeout: 5000 });
            if (res.data?.routes?.length > 0) {
                const route = res.data.routes[0];
                let detourKm = 0;
                let detourMinutes = 0;
                let directDistanceKm = route.distance / 1000;
                let directDurationMinutes = Math.round(route.duration / 60);
                if (waypoints.length > 0) {
                    const directRes = await axios.get(
                        `https://router.project-osrm.org/route/v1/driving/${startCoords[0]},${startCoords[1]};${endCoords[0]},${endCoords[1]}?overview=false`,
                        { timeout: 5000 }
                    );
                    const directRoute = directRes.data?.routes?.[0];
                    if (directRoute) {
                        directDistanceKm = directRoute.distance / 1000;
                        directDurationMinutes = Math.round(directRoute.duration / 60);
                        detourKm = Math.max(0, (route.distance - directRoute.distance) / 1000);
                        detourMinutes = Math.max(0, Math.round((route.duration - directRoute.duration) / 60));
                    }
                }
                return {
                    distanceKm: route.distance / 1000,
                    durationHours: route.duration / 3600,
                    detourKm,
                    detourMinutes,
                    directDistanceKm,
                    directDurationMinutes,
                    source: 'OSRM',
                    isFallback: false,
                    status: 'CONFIRMED_ROAD',
                };
            }
        } catch (e) {
            // Do not silently fall back to Haversine (A3.3 / C5)
        }

        throw new Error(backendError || 'Route calculation failed. Routing services are unavailable.');
    };

    const currentAddressKey = buildRouteCacheKey(watch('load'), watch('unload'));

    async function getDistanceAndTime(force = false) {
        const load = watch('load');
        const unload = watch('unload');

        if (!load || !unload) {
            return;
        }

        const hasLoadInfo = Boolean(load.city || load.postcode || load.street);
        const hasUnloadInfo = Boolean(unload.city || unload.postcode || unload.street);

        if (!hasLoadInfo || !hasUnloadInfo) {
            return;
        }

        const addressKey = buildRouteCacheKey(load, unload);
        const savedRouteKey = watch('relocation.routeAddressKey');
        const currentDistance = Number(watch('relocation.distance'));
        const currentTravelTime = Number(watch('relocation.travelTime'));

        // If route has already been calculated for this EXACT address key and values exist, skip (unless force is true)
        const isAlreadyCalculated = Boolean(
            !force &&
            savedRouteKey &&
            savedRouteKey === addressKey &&
            currentDistance > 0 &&
            currentTravelTime > 0
        );

        if (isAlreadyCalculated) {
            return;
        }

        const currentReqId = ++routeRequestId.current;
        setIsCalculatingDistance(true);
        setRouteError(null);
        const markRouteErrorState = (msg: string) => {
            setRouteError(msg);
            if (addressKey !== savedRouteKey) {
                setValue('relocation.distance', '0', { shouldDirty: true });
                setValue('relocation.travelTime', '0', { shouldDirty: true });
                setValue('relocation.routeAddressKey', '', { shouldDirty: true });
            }
            setValue('relocation.routeSource', '', { shouldDirty: true });
            setValue('relocation.routeStatus', 'ROUTE_ERROR', { shouldDirty: true });
        };

        try {
            const startCoords = await geocodeAddress(load);
            const endCoords = await geocodeAddress(unload);

            // Discard late responses if another calculation was triggered in the meantime
            if (currentReqId !== routeRequestId.current) {
                return;
            }

            if (!startCoords || !endCoords) {
                markRouteErrorState('Unable to resolve coordinates for the load or unload address. Please verify the addresses or enter distance manually.');
                return;
            }

            const extraStops: any[] = Array.isArray(watch('extraStops')) ? watch('extraStops') : [];
            const waypoints: [number, number][] = [];
            for (let i = 0; i < extraStops.length; i++) {
                const st = extraStops[i];
                if (st && (st.city || st.postcode || st.street)) {
                    const wpCoords = await geocodeAddress(st);
                    if (!wpCoords) {
                        markRouteErrorState(`Unable to resolve coordinates for Extra Stop #${i + 1}.`);
                        return;
                    }
                    waypoints.push(wpCoords);
                }
            }

            const route = await calculateRoute(startCoords, endCoords, waypoints);
            if (currentReqId !== routeRequestId.current) {
                return;
            }
            if (waypoints.length > 0 && extraStops.length > 0) {
                const perStopKm = Number(((route.detourKm || 0) / waypoints.length).toFixed(2));
                const perStopMin = Math.round((route.detourMinutes || 0) / waypoints.length);
                const updatedStops = extraStops.map((st: any) => ({
                    ...st,
                    detourKm: st && (st.city || st.postcode || st.street) ? perStopKm : 0,
                    detourMinutes: st && (st.city || st.postcode || st.street) ? perStopMin : 0,
                }));
                setValue('extraStops', updatedStops, { shouldDirty: true });
                setValue('relocation.directDistanceKm', Number((route.directDistanceKm ?? Math.max(0, route.distanceKm - (route.detourKm || 0))).toFixed(2)), { shouldDirty: true });
                setValue('relocation.directDurationMinutes', Number(route.directDurationMinutes ?? Math.max(0, Math.round(route.durationHours * 60) - (route.detourMinutes || 0))), { shouldDirty: true });
                setValue('relocation.routeIncludesDetour', true, { shouldDirty: true });
            } else {
                setValue('relocation.directDistanceKm', Number(route.distanceKm.toFixed(2)), { shouldDirty: true });
                setValue('relocation.directDurationMinutes', Math.round(route.durationHours * 60), { shouldDirty: true });
                setValue('relocation.routeIncludesDetour', false, { shouldDirty: true });
            }
            lastAddressKey.current = addressKey;
            setRouteError(null);
            setValue('relocation.distance', route.distanceKm.toFixed(2), { shouldDirty: true, shouldValidate: true });
            setValue('relocation.travelTime', route.durationHours.toFixed(2), { shouldDirty: true, shouldValidate: true });
            setValue('relocation.routeAddressKey', addressKey, { shouldDirty: true });
            setValue('relocation.routeSource', route.source, { shouldDirty: true });
            setValue('relocation.routeStatus', route.status, { shouldDirty: true });
        } catch (error: any) {
            console.error('Error calculating distance and time:', error);
            if (currentReqId === routeRequestId.current) {
                markRouteErrorState(error?.message || 'Route calculation failed. Please check routing service availability.');
            }
        } finally {
            if (currentReqId === routeRequestId.current) {
                setIsCalculatingDistance(false);
            }
        }
    }

    useEffect(() => {
        getDistanceAndTime().catch(console.error);
    }, [currentAddressKey]);

    let totalVolume = Number(watch('relocation.totalVolume')) || 0;
    let pricePerMeterCubic = Number(watch('relocation.pricePerMeterCubic')) || 0;
    let travelTime = Number(watch('relocation.travelTime')) || 0;
    let pricePerHour = Number(watch('relocation.pricePerHour')) || 0;
    let distance = Number(watch('relocation.distance')) || 0;
    let pricePerKilometer = Number(watch('relocation.pricePerKilometer')) || 0;

    useEffect(() => {
        function filterBoxesData(data: any) {
            if (!Array.isArray(data)) return 0;
            return data.reduce((sum: number, room: any) => {
                const boxes = Array.isArray(room.inventoryItems)
                    ? room.inventoryItems.filter((box: any) => box.quantity > 0)
                    : [];
                const roomBoxesPrice = boxes.reduce((bSum: number, box: any) => {
                    return bSum + ((Number(box.price) || 0) * (Number(box.quantity) || 0));
                }, 0);
                return sum + roomBoxesPrice;
            }, 0);
        }
        const totalBoxesPrice = filterBoxesData(rooms);

        const loadProperty = watch('load.typeOfProperty');
        const unloadProperty = watch('unload.typeOfProperty');
        const propertySurcharges = activeSettings?.standardPrice?.propertySurcharges || localSettings?.standardPrice?.propertySurcharges || settings?.standardPrice?.propertySurcharges || {};

        const loadSurcharge = resolvePropertySurcharge(loadProperty, propertySurcharges);
        const unloadSurcharge = resolvePropertySurcharge(unloadProperty, propertySurcharges);
        const totalPropertySurcharge = loadSurcharge + unloadSurcharge;
        setValue('relocation.loadPropertySurcharge', loadSurcharge);
        setValue('relocation.unloadPropertySurcharge', unloadSurcharge);
        setValue('relocation.propertySurcharge', totalPropertySurcharge);

        const cubicMeterPerHour = Number(activeSettings?.standardPrice?.cubicMeterPerHourPerEmployee || settings?.standardPrice?.cubicMeterPerHourPerEmployee) || 1;
        let priceCalculation = priceAgreement === 'onhourly_basis'
            ? (totalVolume / cubicMeterPerHour) * pricePerMeterCubic
            : totalVolume * pricePerMeterCubic;

        const relocationTotal = priceCalculation + (travelTime * pricePerHour) + (distance * pricePerKilometer) + totalBoxesPrice + totalPropertySurcharge;
        setTotalSum(relocationTotal.toFixed(2) || '0.00');
        setValue('relocation.totalSum', Number(relocationTotal.toFixed(2)) || 0);
        setValue('relocation.priceCalculation', Number(priceCalculation.toFixed(2)) || 0);

        if (cubicMeterPerHour > 0 && totalVolume > 0) {
            setValue('relocation.requiredHours', convertToTimeFormat(totalVolume / cubicMeterPerHour));
        }
    }, [totalVolume, pricePerMeterCubic, travelTime, pricePerHour, distance, pricePerKilometer, priceAgreement, rooms, settings, localSettings, activeSettings, setValue, watch('load.typeOfProperty'), watch('unload.typeOfProperty')]);

    const isServiceSelected = (typeName: string) => {
        if (!Array.isArray(selectedServices)) return true;
        return selectedServices.some(
            (s: any) => s?.serviceTypeName === typeName || (s?.serviceName && s.serviceName.toLowerCase() === typeName.toLowerCase())
        );
    };

    const isPackingSelected = isServiceSelected('packing');
    const isUnpackingSelected = isServiceSelected('unpacking');
    const isAssemblingSelected = isServiceSelected('assembling');
    const isDisassemblingSelected = isServiceSelected('disassembling');
    const isMovingLiftSelected = isServiceSelected('movingLift');
    const isStorageSelected = isServiceSelected('storage');
    const isInsuranceSelected = isServiceSelected('insurance');
    const isCertificateSelected = isServiceSelected('certificate');
    const isMovingPackagesSelected = isServiceSelected('movingPackage');

    let packingRate = Number(watch('packing.appliedPrice')) || 0;
    let unpackingRate = Number(watch('unpacking.appliedPrice')) || 0;

    useEffect(() => {
        function boxesCount(data: any): number {
            if (!Array.isArray(data)) return 0;
            return data.reduce((sum: number, room: any) => {
                const boxes = Array.isArray(room?.inventoryItems)
                    ? room.inventoryItems.filter((box: any) => Number(box.quantity) > 0)
                    : [];
                return sum + boxes.reduce((bSum: number, box: any) => bSum + (Number(box.quantity) || 0), 0);
            }, 0);
        }
        const totalBoxes = boxesCount(rooms);

        // Productivity rates (boxes/hr) read from activeSettings/settings.
        const packingBoxesPerHour = Math.max(1, Number(activeSettings?.standardPrice?.packingBoxPerHour ?? settings?.standardPrice?.packingBoxPerHour) || 10);
        const unpackingBoxesPerHour = Math.max(1, Number(activeSettings?.standardPrice?.unPackagingBoxPerHour ?? settings?.standardPrice?.unPackagingBoxPerHour) || 10);

        // Packing calculations
        if (isPackingSelected) {
            const packingLaborHours = totalBoxes > 0 ? (totalBoxes / packingBoxesPerHour) : 0;
            const totalPackingCharge = packingLaborHours * packingRate;
            setValue('packing.requiredHours', convertToTimeFormat(packingLaborHours));
            setPackingCharges(totalPackingCharge.toFixed(2));
        } else {
            setValue('packing.requiredHours', '00:00');
            setValue('packing.appliedPrice', 0);
            setValue('packing.requiredPackers', 0);
            setPackingCharges('0.00');
        }

        // Unpacking calculations (EXEC-14: Unselected unpacking service contributes no active charge or misleading duration)
        if (isUnpackingSelected) {
            const unpackingLaborHours = totalBoxes > 0 ? (totalBoxes / unpackingBoxesPerHour) : 0;
            const totalUnpackingCharge = unpackingLaborHours * unpackingRate;
            setValue('unpacking.requiredHours', convertToTimeFormat(unpackingLaborHours));
            setUnpackingCharges(totalUnpackingCharge.toFixed(2));
        } else {
            setValue('unpacking.requiredHours', '00:00');
            setValue('unpacking.appliedPrice', 0);
            setValue('unpacking.requiredPackers', 0);
            setUnpackingCharges('0.00');
        }
    }, [rooms, packingRate, unpackingRate, settings, setValue, isPackingSelected, isUnpackingSelected]);

    let assemblingRate = watch('assembling.appliedPrice')
    let dismantleRate = watch('disassembling.appliedPrice')

    useEffect(() => {
        function totalAssembledItemsCount(data: any[], type: string): number {
            if (!Array.isArray(data)) return 0;
            return data.reduce((totalCount: number, room: any) => {
                const items = Array.isArray(room?.[type]) ? room[type] : [];
                const roomCount = items.reduce((sum: number, item: any) => {
                    const isChecked = item?.checked !== false;
                    if (!isChecked) return sum;
                    const qty = Number(item?.quantity);
                    return sum + (!isNaN(qty) && qty > 0 ? qty : 1);
                }, 0);
                return totalCount + roomCount;
            }, 0);
        }

        const totalAssembleCount = totalAssembledItemsCount(rooms, 'assembledItems');
        const totalDismantleCount = totalAssembledItemsCount(rooms, 'dismantledItems');

        const assembleMinutesPerItem = Number(activeSettings?.standardPrice?.assemblingTimePerfurniture ?? settings?.standardPrice?.assemblingTimePerfurniture) || 15;
        const dismantleMinutesPerItem = Number(activeSettings?.standardPrice?.disassemblingTimePerfurniture ?? settings?.standardPrice?.disassemblingTimePerfurniture) || 15;

        const assembleHours = (totalAssembleCount * assembleMinutesPerItem) / 60;
        const dismantleHours = (totalDismantleCount * dismantleMinutesPerItem) / 60;

        setValue('assembling.requiredHours', convertToTimeFormat(assembleHours) || '00:00');
        setValue('disassembling.requiredHours', convertToTimeFormat(dismantleHours) || '00:00');

        const AssemblingCharge = assembleHours * (Number(assemblingRate) || 0);
        const DismantleCharge = dismantleHours * (Number(dismantleRate) || 0);

        setTotalAssemblingCharge(AssemblingCharge.toFixed(2));
        setTotalDismantleCharge(DismantleCharge.toFixed(2));
    }, [assemblingRate, dismantleRate, rooms, settings, setValue]);

    useEffect(() => {
        function totalAssembledItemsLength(data: any[]): number {
            return data.reduce((totalLength: number, room: any) => {
                if (Array.isArray(room?.storageItems)) {
                    const roomTotal = room.storageItems.reduce((roomSum: number, item: any) => {
                        return roomSum + (item?.cubicMeter || 0);
                    }, 0);
                    return totalLength + roomTotal;
                }
                return totalLength;
            }, 0);
        }
        let totalItems = totalAssembledItemsLength(rooms);
        if (totalItems) {
            setValue('storage.storageVolume', totalItems.toFixed(2) || 0);
        }
    }, [setValue])


    let movingLift = watch('movingLift')
    useEffect(() => {
        const liftResult = calculateLiftService({
            isSelected: isMovingLiftSelected,
            quantity: movingLift?.quantity,
            unitPrice: movingLift?.price,
        });
        setMovingLiftCharges(liftResult.charge);
    }, [movingLift?.quantity, movingLift?.price, isMovingLiftSelected]);

    let movingPackages = watch('movingPackages')
    useEffect(() => {
        const validQuantity = Number(movingPackages?.quantity) || 0;
        const validPrice = Number(movingPackages?.price) || 0;
        setMovingPackagesCharge(validQuantity * validPrice);
    }, [movingPackages?.quantity, movingPackages?.price]);

    let insurance = watch('insurance')
    useEffect(() => {

        const validQuantity = Number(insurance?.quantity) || 0;
        const validPrice = Number(insurance?.price) || 0;
        setInsuranceCharge(validQuantity * validPrice);
    }, [insurance?.quantity, insurance?.price]);


    let materials = watch('materials')
    
useEffect(() => {
    if (!Array.isArray(materials)) {
        setMaterialsCharge(0);
        return;
    }
    const totalPrice = materials.reduce((total, item) => {
        const quantity = Number(item.quantity) || 0;
        const price = Number(item.sellingPrice) || 0;
        return total + (quantity * price);
    }, 0);
    setMaterialsCharge(totalPrice);
  
}, [materials]);

    let certificate = watch('certificate')
    useEffect(() => {
        const validQuantity = Number(certificate?.quantity) || 0;
        const validPrice = Number(certificate?.price) || 0;
        setCertificateCharge(validQuantity * validPrice);
    }, [certificate?.quantity, certificate?.price]);

    let storageRate = watch('storage.appliedPrice')
    let storageVolume = watch('storage.storageVolume')
    let additionCharges = watch('storage.additionCharges')
    useEffect(() => {
        const validVolume = Number(storageVolume) || 0;
        const validPrice = Number(storageRate) || 0;
        setTotalStorageCharge((validVolume * validPrice) + Number(additionCharges));
    }, [storageRate, storageVolume, additionCharges]);

    useEffect(() => {
        const validTotalSum = isNaN(Number(totalSum)) ? 0 : Number(totalSum);
        const validPackingCharges = isPackingSelected && !isNaN(Number(packingCharges)) ? Number(packingCharges) : 0;
        const validUnpackingCharges = isUnpackingSelected && !isNaN(Number(unpackingCharges)) ? Number(unpackingCharges) : 0;
        const validMovingLiftCharges = isMovingLiftSelected && !isNaN(Number(movingLiftCharges)) ? Number(movingLiftCharges) : 0;
        const validMovingPackagesCharge = isMovingPackagesSelected && !isNaN(Number(movingPackagesCharge)) ? Number(movingPackagesCharge) : 0;
        const validInsuranceCharge = isInsuranceSelected && !isNaN(Number(insuranceCharge)) ? Number(insuranceCharge) : 0;
        const validMaterialsCharge = isNaN(Number(materialsCharge)) ? 0 : Number(materialsCharge);
        const validCertificateCharge = isCertificateSelected && !isNaN(Number(certificateCharge)) ? Number(certificateCharge) : 0;
        const validAssemblingCharge = isAssemblingSelected && !isNaN(Number(totalAssemblingCharge)) ? Number(totalAssemblingCharge) : 0;
        const validTotalDismantleCharge = isDisassemblingSelected && !isNaN(Number(totalDismantleCharge)) ? Number(totalDismantleCharge) : 0;
        const validTotalStorageCharge = isStorageSelected && !isNaN(Number(totalStorageCharge)) ? Number(totalStorageCharge) : 0;
        const legacyTotal = validTotalSum + validTotalStorageCharge + validAssemblingCharge + validTotalDismantleCharge + validPackingCharges + validUnpackingCharges + validMovingLiftCharges + validMovingPackagesCharge + validInsuranceCharge + validMaterialsCharge + validCertificateCharge;
        const resolvedTotal = useEngineV3Primary && engineV3Price !== null ? engineV3Price : legacyTotal;
        setTotalPrice(resolvedTotal);
        setValue('totalPrice', resolvedTotal);
    }, [useEngineV3Primary, engineV3Price, totalSum, totalAssemblingCharge, totalStorageCharge, totalDismantleCharge, packingCharges, unpackingCharges, movingLiftCharges, movingPackagesCharge, insuranceCharge, materialsCharge, certificateCharge, isPackingSelected, isUnpackingSelected, isMovingLiftSelected, isMovingPackagesSelected, isInsuranceSelected, isCertificateSelected, isAssemblingSelected, isDisassemblingSelected, isStorageSelected]);

    return (
        <div className="p-5 flex flex-col gap-2">
            <div className=" flex justify-end items-center gap-4  cursor-pointer">
            <label className="flex items-center gap-1.5 text-xs font-medium text-gray-600 cursor-pointer">
                <input
                    type="checkbox"
                    checked={useEngineV3Primary}
                    onChange={(e) => setUseEngineV3Primary(e.target.checked)}
                    className="h-4 w-4 accent-[#1976d2]"
                />
                Use Engine v3 as Primary Price
            </label>
            <div className="flex justify-between gap-5 items-center p-4 mb-1 bg-[#1976d2] cursor-pointer text-white rounded">
                <div>
                    <h3 className="text-xl font-medium">
                        Total Price {useEngineV3Primary && engineV3Price !== null ? '(Engine v3, excl. VAT)' : '(excl. VAT)'}:
                    </h3>
                    <span className="text-[11px] text-white/80 block">All estimated rates are calculated excl. VAT</span>
                </div>
                <span className="text-lg font-bold">{formatCurrency(totalPrice || 0)}</span>
            </div>
            </div>
            {/* C5: Extra Stops & Server-Side Detour Routing */}
            <div className="my-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <span className="text-sm font-semibold text-slate-800">Extra Stops (Server-Side Detour Routing)</span>
                    <div className="flex gap-2">
                        <button
                            type="button"
                            onClick={() => {
                                const cur = Array.isArray(watch('extraStops')) ? watch('extraStops') : [];
                                setValue('extraStops', [...cur, { type: 'unload', postcode: '', city: '', m3: 5, floor: 0, hasElevator: false, walkingDistance: 0, parkingDifficult: false, narrowStairs: false, costs: 0, detourKm: 0, detourMinutes: 0 }], { shouldDirty: true });
                            }}
                            className="rounded bg-slate-800 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-700"
                        >
                            + Add Extra Stop
                        </button>
                        {Array.isArray(watch('extraStops')) && watch('extraStops').length > 0 && (
                            <button
                                type="button"
                                onClick={() => getDistanceAndTime(true)}
                                disabled={isCalculatingDistance}
                                className="rounded bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                            >
                                {isCalculatingDistance ? 'Routing...' : 'Recalculate Route & Detours'}
                            </button>
                        )}
                    </div>
                </div>
                {Array.isArray(watch('extraStops')) && watch('extraStops').map((stop: any, idx: number) => {
                    const updateStopField = (patch: Record<string, any>) => {
                        const cur = [...(watch('extraStops') || [])];
                        cur[idx] = { ...cur[idx], ...patch };
                        setValue('extraStops', cur, { shouldDirty: true });
                    };
                    const stopType = stop?.type === 'load' || stop?.soort === 'laad' ? 'load' : 'unload';
                    return (
                        <div key={idx} className="mt-2 bg-white p-2.5 rounded border border-slate-200 text-xs space-y-2">
                            <div className="grid grid-cols-2 sm:grid-cols-7 gap-2 items-center">
                                <select
                                    aria-label={`Extra Stop ${idx + 1} Type`}
                                    value={stopType}
                                    onChange={(e) => updateStopField({ type: e.target.value, soort: e.target.value === 'load' ? 'laad' : 'los' })}
                                    className="p-1.5 border rounded bg-white"
                                >
                                    <option value="unload">Unload Stop</option>
                                    <option value="load">Load Stop</option>
                                </select>
                                <input
                                    type="text"
                                    placeholder="Postcode"
                                    aria-label={`Extra Stop ${idx + 1} Postcode`}
                                    value={stop?.postcode || ''}
                                    onChange={(e) => updateStopField({ postcode: e.target.value })}
                                    className="p-1.5 border rounded"
                                />
                                <input
                                    type="text"
                                    placeholder="City"
                                    aria-label={`Extra Stop ${idx + 1} City`}
                                    value={stop?.city || ''}
                                    onChange={(e) => updateStopField({ city: e.target.value })}
                                    className="p-1.5 border rounded"
                                />
                                <label className="flex items-center gap-1">
                                    <span className="text-slate-500">m³</span>
                                    <input
                                        type="number"
                                        min={0}
                                        placeholder="m³"
                                        aria-label={`Extra Stop ${idx + 1} Volume m3`}
                                        value={stop?.m3 ?? 5}
                                        onChange={(e) => updateStopField({ m3: Number(e.target.value) || 0 })}
                                        className="w-full p-1.5 border rounded"
                                    />
                                </label>
                                <label className="flex items-center gap-1">
                                    <span className="text-slate-500">Floor</span>
                                    <input
                                        type="number"
                                        min={0}
                                        placeholder="Floor"
                                        aria-label={`Extra Stop ${idx + 1} Floor`}
                                        value={stop?.floor ?? 0}
                                        onChange={(e) => updateStopField({ floor: Number(e.target.value) || 0 })}
                                        className="w-full p-1.5 border rounded"
                                    />
                                </label>
                                <label className="flex items-center gap-1">
                                    <span className="text-slate-500">€</span>
                                    <input
                                        type="number"
                                        min={0}
                                        placeholder="Parking / Costs €"
                                        aria-label={`Extra Stop ${idx + 1} Costs EUR`}
                                        value={stop?.costs ?? 0}
                                        onChange={(e) => updateStopField({ costs: Number(e.target.value) || 0 })}
                                        className="w-full p-1.5 border rounded"
                                    />
                                </label>
                                <button
                                    type="button"
                                    onClick={() => {
                                        const cur = (watch('extraStops') || []).filter((_: any, i: number) => i !== idx);
                                        setValue('extraStops', cur, { shouldDirty: true });
                                        if (cur.length === 0 && watch('relocation.routeIncludesDetour')) {
                                            const dKm = Number(watch('relocation.directDistanceKm') || 0);
                                            const dMin = Number(watch('relocation.directDurationMinutes') || 0);
                                            setValue('relocation.routeIncludesDetour', false, { shouldDirty: true });
                                            if (dKm > 0) setValue('relocation.distance', dKm.toFixed(2), { shouldDirty: true });
                                            if (dMin > 0) setValue('relocation.travelTime', (dMin / 60).toFixed(2), { shouldDirty: true });
                                        }
                                    }}
                                    className="text-red-600 font-semibold hover:underline text-right"
                                >
                                    Remove
                                </button>
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-center pt-1 border-t border-slate-100">
                                <label className="flex items-center gap-1">
                                    <span className="text-slate-500 whitespace-nowrap">Detour km</span>
                                    <input
                                        type="number"
                                        min={0}
                                        aria-label={`Extra Stop ${idx + 1} Detour km`}
                                        value={stop?.detourKm ?? 0}
                                        onChange={(e) => updateStopField({ detourKm: Number(e.target.value) || 0 })}
                                        className="w-full p-1 border rounded"
                                    />
                                </label>
                                <label className="flex items-center gap-1">
                                    <span className="text-slate-500 whitespace-nowrap">Detour min</span>
                                    <input
                                        type="number"
                                        min={0}
                                        aria-label={`Extra Stop ${idx + 1} Detour minutes`}
                                        value={stop?.detourMinutes ?? 0}
                                        onChange={(e) => updateStopField({ detourMinutes: Number(e.target.value) || 0 })}
                                        className="w-full p-1 border rounded"
                                    />
                                </label>
                                <label className="flex items-center gap-1">
                                    <span className="text-slate-500 whitespace-nowrap">Walk m</span>
                                    <input
                                        type="number"
                                        min={0}
                                        aria-label={`Extra Stop ${idx + 1} Walking distance m`}
                                        value={stop?.walkingDistance ?? 0}
                                        onChange={(e) => updateStopField({ walkingDistance: Number(e.target.value) || 0 })}
                                        className="w-full p-1 border rounded"
                                    />
                                </label>
                                <label className="flex items-center gap-1.5 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={Boolean(stop?.hasElevator)}
                                        onChange={(e) => updateStopField({ hasElevator: e.target.checked })}
                                    />
                                    <span>Elevator</span>
                                </label>
                                <label className="flex items-center gap-1.5 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={Boolean(stop?.parkingDifficult)}
                                        onChange={(e) => updateStopField({ parkingDifficult: e.target.checked })}
                                    />
                                    <span>Diff. Parking</span>
                                </label>
                                <label className="flex items-center gap-1.5 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={Boolean(stop?.narrowStairs)}
                                        onChange={(e) => updateStopField({ narrowStairs: e.target.checked })}
                                    />
                                    <span>Narrow Stairs</span>
                                </label>
                            </div>
                        </div>
                    );
                })}
            </div>
            {specialsCatalog.length > 0 && (
                <div className="my-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                    <div className="mb-2 flex items-center justify-between">
                        <span className="text-sm font-semibold text-slate-800">
                            Special Items (Heavy / Minimum Crew Requirements)
                        </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {specialsCatalog.map((item: any) => {
                            const selectedSpecials: any[] = Array.isArray(watch('specials')) ? watch('specials') : [];
                            const existing = selectedSpecials.find((s: any) => s?.id === item.id);
                            const qty = Number(existing?.n || 0);
                            const setSpecialQty = (nextQty: number) => {
                                const clamped = Math.max(0, Math.floor(nextQty || 0));
                                const filtered = selectedSpecials.filter((s: any) => s?.id !== item.id);
                                const nextList = clamped > 0 ? [...filtered, { id: item.id, n: clamped }] : filtered;
                                setValue('specials', nextList, { shouldDirty: true });
                            };
                            return (
                                <div key={item.id} className="flex items-center justify-between gap-2 rounded border border-slate-200 bg-white px-2.5 py-2 text-xs">
                                    <div>
                                        <div className="font-semibold text-slate-800">{item.naam || item.id}</div>
                                        <div className="text-[11px] text-slate-500">
                                            Min crew: {item.min_ploeg || 2} • {item.manuren || 0}h
                                        </div>
                                    </div>
                                    <input
                                        type="number"
                                        min={0}
                                        aria-label={`${item.naam || item.id} quantity`}
                                        value={qty}
                                        onChange={(e) => setSpecialQty(Number(e.target.value))}
                                        className="w-16 rounded border border-slate-300 px-2 py-1 text-center font-medium"
                                    />
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
            <div className="my-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-800">
                        Time Windows &amp; Overnight Schedule
                    </span>
                    <label className="flex items-center gap-2 text-xs text-slate-700">
                        <span className="font-medium">Overnight Stay:</span>
                        <select
                            aria-label="Overnight Stay Mode"
                            value={watch('overnachten') || 'auto'}
                            onChange={(e) => setValue('overnachten', e.target.value, { shouldDirty: true })}
                            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                        >
                            <option value="auto">Automatic (Recommended)</option>
                            <option value="ja">Yes (Overnight Stay)</option>
                            <option value="nee">No (Return Every Day)</option>
                        </select>
                    </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="rounded border border-slate-200 bg-white p-2.5">
                        <div className="mb-1.5 font-semibold text-slate-700">Loading Window</div>
                        <div className="flex items-center gap-1.5">
                            <input
                                type="time"
                                aria-label="Loading window from"
                                value={watch('venster.laden.van') || ''}
                                onChange={(e) => setValue('venster.laden.van', e.target.value, { shouldDirty: true })}
                                className="w-full rounded border border-slate-300 px-2 py-1"
                            />
                            <span className="text-slate-400">–</span>
                            <input
                                type="time"
                                aria-label="Loading window to"
                                value={watch('venster.laden.tot') || ''}
                                onChange={(e) => setValue('venster.laden.tot', e.target.value, { shouldDirty: true })}
                                className="w-full rounded border border-slate-300 px-2 py-1"
                            />
                        </div>
                    </div>
                    <div className="rounded border border-slate-200 bg-white p-2.5">
                        <div className="mb-1.5 font-semibold text-slate-700">Unloading Window</div>
                        <div className="flex items-center gap-1.5">
                            <input
                                type="time"
                                aria-label="Unloading window from"
                                value={watch('venster.lossen.van') || ''}
                                onChange={(e) => setValue('venster.lossen.van', e.target.value, { shouldDirty: true })}
                                className="w-full rounded border border-slate-300 px-2 py-1"
                            />
                            <span className="text-slate-400">–</span>
                            <input
                                type="time"
                                aria-label="Unloading window to"
                                value={watch('venster.lossen.tot') || ''}
                                onChange={(e) => setValue('venster.lossen.tot', e.target.value, { shouldDirty: true })}
                                className="w-full rounded border border-slate-300 px-2 py-1"
                            />
                        </div>
                    </div>
                    <div className="rounded border border-slate-200 bg-white p-2.5">
                        <div className="mb-1.5 font-semibold text-slate-700">Working Day Window</div>
                        <div className="flex items-center gap-1.5">
                            <input
                                type="time"
                                aria-label="Working day window from"
                                value={watch('venster.dag.van') || ''}
                                onChange={(e) => setValue('venster.dag.van', e.target.value, { shouldDirty: true })}
                                className="w-full rounded border border-slate-300 px-2 py-1"
                            />
                            <span className="text-slate-400">–</span>
                            <input
                                type="time"
                                aria-label="Working day window to"
                                value={watch('venster.dag.tot') || ''}
                                onChange={(e) => setValue('venster.dag.tot', e.target.value, { shouldDirty: true })}
                                className="w-full rounded border border-slate-300 px-2 py-1"
                            />
                        </div>
                    </div>
                </div>
            </div>
            <PricingV3AdviceWidget
                isMovingLiftSelected={isMovingLiftSelected}
                onEngineV3Calculated={(calcData) => {
                    if (calcData && typeof calcData.fixed_price_shown === 'number') {
                        setEngineV3Price(calcData.fixed_price_shown);
                    } else {
                        setEngineV3Price(null);
                    }
                }}
            />
            {((routeError && watch('relocation.routeStatus') !== 'MANUAL_OVERRIDE') || missingRates.length > 0) && (
                <div className="mb-3 rounded border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
                    {routeError && watch('relocation.routeStatus') !== 'MANUAL_OVERRIDE' && (
                        <p className="font-medium">Routing Error: {routeError}</p>
                    )}
                    {missingRates.length > 0 && (
                        <p className="font-medium">Missing Pricing Rate(s): {missingRates.join(', ')}. Configure a package or global standard rate or enter a rate manually.</p>
                    )}
                </div>
            )}
            <RelocationCalculation
                totalSum={totalSum}
                priceAgreement={priceAgreement}
                rooms={rooms}
                onRecalculateDistance={() => getDistanceAndTime(true)}
                isCalculatingDistance={isCalculatingDistance}
                packageData={packageData}
                activeSettings={activeSettings}
            />
            { materialsCharge > 0 && (
                <MaterialsCalculation totalSum={materialsCharge} materials={data.materials} />
            )}
            {selectedServices.find(
                (service: any) => service.serviceTypeName === "movingLift"
            ) && <ServiceDetails service={'movingLift'} serviceCharge={movingLiftCharges} price={selectedServices.find((service: any) => service.serviceTypeName === "movingLift")?.price} />}
            {selectedServices.find(
                (service: any) => service.serviceTypeName === "movingPackage"
            ) && <ServiceDetails service={'movingPackages'} serviceCharge={movingPackagesCharge} price={selectedServices.find((service: any) => service.serviceTypeName === "movingPackage")?.price} />}
            {selectedServices.find(
                (service: any) => service.serviceTypeName === "insurance"
            ) && <ServiceDetails service={'insurance'} serviceCharge={insuranceCharge} price={selectedServices.find((service: any) => service.serviceTypeName === "insurance")?.price} />}
            {selectedServices.find(
                (service: any) => service.serviceTypeName === "certificate"
            ) && <ServiceDetails service={'certificate'} serviceCharge={certificateCharge} price={selectedServices.find((service: any) => service.serviceTypeName === "certificate")?.price} />}
            {selectedServices.find(
                (service: any) => service.serviceTypeName === "packing"
            ) && <PackingCalculation packingCharges={packingCharges} type='packing' price={selectedServices.find((service: any) => service.serviceTypeName === "packing")?.price} />}
            {selectedServices.find(
                (service: any) => service.serviceTypeName === "unpacking"
            ) && <PackingCalculation packingCharges={unpackingCharges} type='unpacking' price={selectedServices.find((service: any) => service.serviceTypeName === "unpacking")?.price} />}
            {selectedServices.find(
                (service: any) => service.serviceTypeName === "assembling"
            ) && <AssemblingCalculation packingCharges={totalAssemblingCharge} type='assembling' price={selectedServices.find((service: any) => service.serviceTypeName === "assembling")?.price} />}
            {selectedServices.find(
                (service: any) => service.serviceTypeName === "disassembling"
            ) && <AssemblingCalculation packingCharges={totalDismantleCharge} type='disassembling' price={selectedServices.find((service: any) => service.serviceTypeName === "disassembling")?.price} />}
            {selectedServices.find(
                (service: any) => service.serviceTypeName === "storage"
            ) && <StorageCalculation packingCharges={totalStorageCharge} type='storage' price={selectedServices.find((service: any) => service.serviceTypeName === "storage")?.price} />}
        </div>
    );
};

export default PriceCalculation;

const ServiceDetails: React.FC<any> = ({ service, price, serviceCharge }) => {
    const { control, setValue } = useFormContext() as any;
    useEffect(() => {
        setValue(`${service}.price`, price)
    }, [])

    return (
<details className="group overflow-hidden border border-slate-200 bg-white transition-all duration-300">
  {/* Header */}
  <summary className="list-none cursor-pointer bg-gradient-to-r from-slate-50 to-gray-100 p-4">
    <div className="flex items-center justify-between">
      <div>
        <h3 className="text-xl font-medium capitalize">
          {service} Service
        </h3>
      </div>

      <div className="flex items-center gap-4">
        <p className="text-lg font-bold">
          {formatCurrency(serviceCharge || 0)}
        </p>

        <span className="transform transition-transform group-open:rotate-180">
          ▼
        </span>
      </div>
    </div>
  </summary>

  {/* Content */}
  <div className="bg-slate-50 p-6">
    <div className="bg-white border border-slate-200 p-5 shadow-sm">
      <h4 className="mb-5 font-semibold text-slate-800 capitalize">
        {service} Details
      </h4>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">


        {/* Quantity */}
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">
            Quantity
          </label>

          <Controller
            name={`${service}.quantity`}
            control={control}
            defaultValue="0"
            render={({ field }) => (
              <input
                {...field}
                type="number"
                min={0}
                placeholder="Enter quantity"
                className="w-full rounded-[5px] border border-slate-300 bg-slate-50 px-4 py-3 text-slate-800 outline-none transition-all focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
              />
            )}
          />
        </div>

        {/* Price */}
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">
            Price
          </label>

          <Controller
            name={`${service}.price`}
            control={control}
            defaultValue="0"
            render={({ field }) => (
              <input
                {...field}
                type="number"
                min={0}
                placeholder="Enter amount"
                className="w-full rounded-[5px] border border-slate-300 bg-slate-50 px-4 py-3 text-slate-800 outline-none transition-all focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
              />
            )}
          />
        </div>


      </div>
    </div>
  </div>
</details>
    )
}

