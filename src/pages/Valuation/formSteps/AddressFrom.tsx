import React from "react";
import { Controller, useFormContext } from "react-hook-form";
import { lookupDutchAddress } from "../../../utils/dutchAddressLookup";
import { getEffectiveCountries, getEffectivePropertyTypes } from "../../../utils/referenceData";

const AddressForm: React.FC<any> = ({ countries, type, property }) => {
    const { control, register, watch, setValue, formState: { errors } } = useFormContext() as any;

    const effectiveCountries = React.useMemo(() => getEffectiveCountries(countries), [countries]);
    const effectiveProperties = React.useMemo(() => getEffectivePropertyTypes(property), [property]);

    const elevator = watch(`${type}.hasElevator`);
    const addressKnown = watch(`knownAddress`);
    const currentCountry = watch(`${type}.country`);

    const [isLookingUp, setIsLookingUp] = React.useState(false);
    const [lookupStatus, setLookupStatus] = React.useState<string | null>(null);

    // Initialize default country to Netherlands for load/unload if blank
    React.useEffect(() => {
        if (!currentCountry) {
            setValue(`${type}.country`, 'Netherlands');
        }
    }, [currentCountry, setValue, type]);

    const handleAddressLookup = async () => {
        const rawPostcode = watch(`${type}.postcode`) || '';
        const houseNumber = watch(`${type}.houseNumber`) || '';
        const addition = watch(`${type}.addition`) || '';
        const country = watch(`${type}.country`) || 'Netherlands';

        if (!rawPostcode || !houseNumber) {
            return;
        }

        setIsLookingUp(true);
        setLookupStatus(null);
        try {
            const result = await lookupDutchAddress({
                postcode: rawPostcode,
                houseNumber,
                addition,
                country
            });
            if (result.success && result.street && result.city) {
                setValue(`${type}.street`, result.street, { shouldValidate: true, shouldDirty: true });
                setValue(`${type}.city`, result.city, { shouldValidate: true, shouldDirty: true });
                if (!watch(`${type}.country`)) {
                    setValue(`${type}.country`, 'Netherlands', { shouldValidate: true, shouldDirty: true });
                }
                setValue('relocation.routeAddressKey', '', { shouldDirty: true });
                setLookupStatus(result.message || `✓ Address found: ${result.street}, ${result.city}`);
            } else if (result.message && !result.message.includes('Foreign country')) {
                setLookupStatus(result.message);
            }
        } finally {
            setIsLookingUp(false);
        }
    };

    return (
        <div className="p-10">
            {type === 'unload' && <div className="mb-4">
                <label className="block text-lg font-medium mb-2">Is the unloading address already known ?</label>
                <div className="flex gap-4">
                    <Controller
                        name={`knownAddress`}
                        control={control}
                        render={({ field }) => (
                            <button
                                type="button"
                                {...field}
                                onClick={() => field.onChange(true)} // Set elevator to true
                                className={`px-10 py-2 rounded-md ${field.value ? "bg-blue-500 text-white" : "bg-white"}`}
                            >
                                Yes
                            </button>
                        )}
                    />
                    <Controller
                        name={`knownAddress`}
                        control={control}
                        render={({ field }) => (
                            <button
                                type="button"
                                {...field}
                                onClick={() => field.onChange(false)} // Set elevator to false
                                className={`px-10 py-2 rounded-md ${!field.value ? "bg-blue-500 text-white" : "bg-white"}`}>
                                No
                            </button>
                        )}
                    />
                </div>
            </div>}
            {(!!addressKnown || type === 'load') && <div className="w-full">
                {/* Postcode */}
                <div className="mb-4">
                    <div className="flex items-center justify-between">
                        <label htmlFor="postcode" className="block text-lg font-medium">Postcode*</label>
                        {isLookingUp && <span className="text-xs text-primary animate-pulse">Looking up Dutch address...</span>}
                    </div>
                    <input
                        {...register(`${type}.postcode`, {
                            required: "Postcode is required.",
                            onChange: () => setValue('relocation.routeAddressKey', '', { shouldDirty: true }),
                        })}
                        type="text"
                        id="postcode"
                        placeholder="e.g. 1012 JS"
                        onBlur={handleAddressLookup}
                        className="mt-1 font-medium block w-full px-4 py-2 border border-gray shadow focus:outline-none focus:ring-2 focus:ring-blue"
                    />
                    {errors[type]?.postcode && <p className="text-danger text-md mt-1">{errors[type]?.postcode.message}</p>}
                </div>

                {/* House Number */}
                <div className="mb-4">
                    <label htmlFor="houseNumber" className="block text-lg font-medium">House number*</label>
                    <input
                        {...register(`${type}.houseNumber`, {
                            required: "House number is required.",
                            onChange: () => setValue('relocation.routeAddressKey', '', { shouldDirty: true }),
                        })}
                        type="text"
                        id="houseNumber"
                        placeholder="e.g. 1"
                        onBlur={handleAddressLookup}
                        className="mt-1 font-medium block w-full px-4 py-2 border border-gray shadow focus:outline-none focus:ring-2 focus:ring-blue"
                    />
                    {errors[type]?.houseNumber && <p className="text-danger text-md mt-1">{errors[type]?.houseNumber?.message}</p>}
                </div>

                {/* Addition */}
                <div className="mb-4">
                    <label htmlFor="addition" className="block text-lg font-medium">Addition</label>
                    <input
                        {...register(`${type}.addition`, {
                            onChange: () => setValue('relocation.routeAddressKey', '', { shouldDirty: true }),
                        })}
                        type="text"
                        id="addition"
                        placeholder="e.g. A / bis"
                        onBlur={handleAddressLookup}
                        className="mt-1 font-medium block w-full px-4 py-2 border border-gray shadow focus:outline-none focus:ring-2 focus:ring-blue"
                    />
                </div>

                {lookupStatus && (
                    <div className={`mb-4 px-3 py-2 rounded-lg text-xs font-semibold ${lookupStatus.startsWith('✓') ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'}`}>
                        {lookupStatus}
                    </div>
                )}

                <div className="mb-4">
                    <label htmlFor="street" className="block text-lg font-medium">Street*</label>
                    <input
                        {...register(`${type}.street`, {
                            required: "street is required.",
                            onChange: () => setValue('relocation.routeAddressKey', '', { shouldDirty: true }),
                        })}
                        type="text"
                        id="street"
                        placeholder="Street name"
                        className="mt-1 font-medium block w-full px-4 py-2 border border-gray shadow focus:outline-none focus:ring-2 focus:ring-blue"
                    />
                    {errors[type]?.street && <p className="text-danger text-md mt-1">{errors[type]?.street?.message}</p>}
                </div>
                <div className="mb-4">
                    <label htmlFor="city" className="block text-lg font-medium">City*</label>
                    <input
                        {...register(`${type}.city`, {
                            required: "city is required.",
                            onChange: () => setValue('relocation.routeAddressKey', '', { shouldDirty: true }),
                        })}
                        type="text"
                        id="city"
                        placeholder="City"
                        className="mt-1 font-medium block w-full px-4 py-2 border border-gray shadow focus:outline-none focus:ring-2 focus:ring-blue"
                    />
                    {errors[type]?.city && <p className="text-danger text-md mt-1">{errors[type]?.city?.message}</p>}
                </div>

                {/* Land */}
                <div className="mb-4">
                    <label htmlFor="country" className="block text-lg font-medium">Country*</label>
                    <select
                        {...register(`${type}.country`, {
                            required: "Please select a country.",
                            onChange: () => setValue('relocation.routeAddressKey', '', { shouldDirty: true }),
                        })}
                        id="country"
                        defaultValue="Netherlands"
                        className="mt-1 font-medium block w-full px-4 py-2 border border-gray shadow focus:outline-none focus:ring-2 focus:ring-blue"
                    >
                        <option value="">Select Country</option>
                        {effectiveCountries.map((country: string) => (
                            <option key={country} value={country}>{country}</option>
                        ))}
                    </select>
                    {errors[type]?.country && <p className="text-danger text-md mt-1">{errors[type]?.country?.message}</p>}
                </div>

                {/* Type of Property */}
                <div className="mb-4">
                    <label htmlFor="typeOfProperty" className="block text-lg font-medium">Type of property*</label>
                    <select
                        {...register(`${type}.typeOfProperty`, { required: "Type of property is required." })}
                        id="typeOfProperty"
                        className="mt-1 font-medium block w-full px-4 py-2 border border-gray shadow focus:outline-none focus:ring-2 focus:ring-blue"
                    >
                        <option value="">Select property</option>
                        {effectiveProperties.map((prop: string) => (
                            <option key={prop} value={prop}>{prop}</option>
                        ))}
                    </select>
                    {errors[type]?.typeOfProperty && <p className="text-danger text-md mt-1">{errors[type]?.typeOfProperty?.message}</p>}
                </div>

                {/* Floor */}
                <div className="mb-4">
                    <label htmlFor="floor" className="block text-lg font-medium">On which floor?*</label>
                    <input
                        {...register(`${type}.floor`, { required: "Floor information is required." })}
                        type="text"
                        inputMode="numeric"
                        id="floor"
                        className="mt-1 font-medium block w-full px-4 py-2 border border-gray shadow focus:outline-none focus:ring-2 focus:ring-blue"
                    />
                    {errors[type]?.floor && <p className="text-danger text-md mt-1">{errors[type]?.floor?.message}</p>}
                </div>

                <div className="mb-4">
                    <label className="block text-lg font-medium mb-2">Is there an elevator?</label>
                    <div className="flex gap-4">
                        <Controller
                            name={`${type}.hasElevator`}
                            control={control}
                            render={({ field }) => (
                                <button
                                    type="button"
                                    {...field}
                                    onClick={() => field.onChange(true)} // Set elevator to true
                                    className={`px-10 py-2  rounded-md ${field.value ? "bg-blue-500 text-white" : "bg-white"}`}
                                >
                                    Yes
                                </button>
                            )}
                        />
                        <Controller
                            name={`${type}.hasElevator`}
                            control={control}
                            render={({ field }) => (
                                <button
                                    type="button"
                                    {...field}
                                    onClick={() => field.onChange(false)} // Set elevator to false
                                    className={`px-10 py-2 rounded-md ${!field.value ? "bg-blue-500 text-white" : "bg-white"}`}
                                >
                                    No
                                </button>
                            )}
                        />
                    </div>
                </div>

                {elevator && (
                    <>
                        <div className="mb-4">
                            <label htmlFor="distanceToLift" className="block text-lg font-medium">Distance from car to lift</label>
                            <input
                                {...register(`${type}.distanceToLift`, { required: "Distance from car to lift is required." })}
                                type="number"
                                min={0}
                                id="distanceToLift"
                                className="mt-1 font-medium block w-full px-4 py-2 border border-gray shadow focus:outline-none focus:ring-2 focus:ring-blue"
                            />
                            {errors[type]?.distanceToLift && <p className="text-danger text-md mt-1">{errors[type]?.distanceToLift?.message}</p>}
                        </div>

                        <div className="mb-5">
                            <label htmlFor="distanceToApartment" className="block text-lg font-medium">Distance from elevator to apartment</label>
                            <input
                                {...register(`${type}.distanceToApartment`, { required: "Distance to apartment is required." })}
                                type="number"
                                min={0}
                                id="distanceToApartment"
                                className="mt-1 font-medium block w-full px-4 py-2 border border-gray shadow focus:outline-none focus:ring-2 focus:ring-blue"
                            />
                            {errors[type]?.distanceToApartment && (
                                <p className="text-danger text-md mt-1">{errors[type]?.distanceToApartment?.message}</p>
                            )}
                        </div>
                    </>
                )}


                {/* Traffic Signs */}
                <div className="mb-5">
                    <label className="block text-lg font-medium mb-2">Should traffic signs be placed?</label>
                    <div className="flex gap-4">
                        <Controller
                            name={`${type}.placingSigns`}
                            control={control}
                            render={({ field }) => (
                                <button
                                    type="button"
                                    {...field}
                                    onClick={() => field.onChange(true)} // Set elevator to true
                                    className={`px-10 py-2 rounded-md ${field.value ? "bg-blue-500 text-white" : "bg-white"}`}
                                >
                                    Yes
                                </button>
                            )}
                        />
                        <Controller
                            name={`${type}.placingSigns`}
                            control={control}
                            render={({ field }) => (
                                <button
                                    type="button"
                                    {...field}
                                    onClick={() => field.onChange(false)} // Set elevator to false
                                    className={`px-10 py-2 rounded-md ${!field.value ? "bg-blue-500 text-white" : "bg-white"}`}
                                >
                                    No
                                </button>
                            )}
                        />
                    </div>
                </div>
                <div className="mb-4">
                    <label className="block text-lg font-medium mb-2">Is a Permit Required?</label>
                    <div className="flex gap-4">
                        <Controller
                            name={`${type}.applyForPermit`}
                            control={control}
                            render={({ field }) => (
                                <button
                                    type="button"
                                    {...field}
                                    onClick={() => field.onChange(true)} // Set elevator to true
                                    className={`px-10 py-2 rounded-md ${field.value ? "bg-blue-500 text-white" : "bg-white"}`}
                                >
                                    Yes
                                </button>
                            )}
                        />
                        <Controller
                            name={`${type}.applyForPermit`}
                            control={control}
                            render={({ field }) => (
                                <button
                                    type="button"
                                    {...field}
                                    onClick={() => field.onChange(false)} // Set elevator to false
                                    className={`px-10 py-2 rounded-md ${!field.value ? "bg-blue-500 text-white" : "bg-white"}`}
                                >
                                    No
                                </button>
                            )}
                        />
                    </div>
                </div>

                {/* C6: Walking Distance, Parking & Narrow Stairs */}
                <div className="mb-4 grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-200">
                    <div>
                        <label htmlFor={`${type}-walkingDistance`} className="block text-sm font-medium mb-1">
                            Walking distance (m)
                        </label>
                        <input
                            id={`${type}-walkingDistance`}
                            type="number"
                            min={0}
                            placeholder="e.g. 25"
                            className="mt-1 block w-full p-2.5 shadow text-base"
                            {...register(`${type}.walkingDistance`)}
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium mb-2">Difficult parking?</label>
                        <div className="flex gap-2">
                            <Controller
                                name={`${type}.parkingDifficult`}
                                control={control}
                                render={({ field }) => (
                                    <>
                                        <button
                                            type="button"
                                            onClick={() => field.onChange(true)}
                                            className={`px-5 py-2 rounded-md text-sm ${field.value ? "bg-blue-500 text-white" : "bg-white"}`}
                                        >
                                            Yes
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => field.onChange(false)}
                                            className={`px-5 py-2 rounded-md text-sm ${!field.value ? "bg-blue-500 text-white" : "bg-white"}`}
                                        >
                                            No
                                        </button>
                                    </>
                                )}
                            />
                        </div>
                    </div>
                    <div>
                        <label className="block text-sm font-medium mb-2">Narrow stairs?</label>
                        <div className="flex gap-2">
                            <Controller
                                name={`${type}.narrowStairs`}
                                control={control}
                                render={({ field }) => (
                                    <>
                                        <button
                                            type="button"
                                            onClick={() => field.onChange(true)}
                                            className={`px-5 py-2 rounded-md text-sm ${field.value ? "bg-blue-500 text-white" : "bg-white"}`}
                                        >
                                            Yes
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => field.onChange(false)}
                                            className={`px-5 py-2 rounded-md text-sm ${!field.value ? "bg-blue-500 text-white" : "bg-white"}`}
                                        >
                                            No
                                        </button>
                                    </>
                                )}
                            />
                        </div>
                    </div>
                </div>
            </div>}

        </div>
    );
};

export default AddressForm;
