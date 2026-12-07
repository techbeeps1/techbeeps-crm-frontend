import React from "react";
import DragCloseDrawer from "../DragCloseDrawer";
import {
    Button,
} from '@mui/material';
import AddressForm from "./AddressFrom";
import { useFormContext } from "react-hook-form";


export const AddressDrawer: React.FC<any> = ({selectItem, setSelectItem, countries, type, property }) => {

    const { handleSubmit, setValue } = useFormContext() as any;

    const handleNext = () => {
        handleSubmit(() => {
            setValue('relocation.routeAddressKey', '', { shouldDirty: true });
            setSelectItem(false);
            console.log(type)
        })();
    };

    return (
        <div className="grid place-content-center">
            <DragCloseDrawer open={selectItem} setOpen={setSelectItem}>
                <div className="flex justify-center align-center flex-col h-full space-y-4 text-neutral-400" style={{ minWidth: '650px' }}>
                    <div className="h-full overflow-auto" style={{ scrollbarWidth: 'none' }}>
                        <AddressForm countries={countries} type={type} property={property} />
                    </div>
                    <div className="bg-sky-900 flex justify-between">
                        <Button
                            variant="contained"
                            color="primary"
                            onClick={() => setSelectItem(false)}
                        >
                            Close
                        </Button>
                        <Button
                            variant="contained"
                            color="primary"
                            onClick={handleNext}
                        >
                            Submit
                        </Button>
                    </div>
                </div>
            </DragCloseDrawer>
        </div>
    );
};