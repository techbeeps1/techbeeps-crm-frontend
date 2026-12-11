import React, { useState } from 'react';
import { Modal, Box } from '@mui/material';
import { MdQrCode2, MdClose, MdPrint } from 'react-icons/md';

interface StorageQrModalProps {
  storage: any;
}

const StorageQrModal: React.FC<StorageQrModalProps> = ({ storage }) => {
  const [open, setOpen] = useState(false);

  if (!storage) return null;

  const unitNum = storage.number || storage.storageNumber || storage._id?.slice(-6);
  const customerName = storage.customer
    ? `${storage.customer.firstName || ''} ${storage.customer.lastName || ''}`.trim()
    : 'Unassigned';
  const qrPayload = [
    `Storage Unit: #${unitNum}`,
    `Warehouse: ${storage.warehouse?.name || 'N/A'}`,
    `Type: ${storage.storageType || 'Unit'}`,
    `Status: ${storage.storageStatus || 'N/A'}`,
    `Holder: ${storage.holderState || 'ready'}`,
    `Customer: ${customerName}`,
  ].join('\n');

  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(qrPayload)}`;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-strokedark bg-white dark:bg-meta-4 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 transition-all cursor-pointer"
      >
        <MdQrCode2 className="w-4 h-4 text-primary" />
        <span>QR Label</span>
      </button>

      <Modal open={open} onClose={() => setOpen(false)}>
        <Box className="fixed inset-0 flex items-center justify-center p-4 z-50">
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="relative bg-white dark:bg-boxdark rounded-2xl shadow-2xl max-w-sm w-full p-6 z-10 border border-slate-100 dark:border-strokedark text-center">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <MdClose className="w-5 h-5" />
            </button>

            <h3 className="text-base font-bold text-slate-800 dark:text-white">
              Storage Unit #{storage.number || storage.storageNumber || storage._id?.slice(-6)}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {storage.warehouse?.name || 'Warehouse'} • {storage.storageType || 'Unit'}
            </p>

            <div className="my-5 flex justify-center">
              <div className="p-3 bg-white rounded-xl border border-slate-200 inline-block">
                <img src={qrUrl} alt="Storage QR Label" className="w-44 h-44" />
              </div>
            </div>

            {storage.customer && (
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-4">
                Customer: {storage.customer.firstName} {storage.customer.lastName}
              </p>
            )}

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary/90 cursor-pointer"
            >
              <MdPrint className="w-4 h-4" />
              <span>Print Label</span>
            </button>
          </div>
        </Box>
      </Modal>
    </>
  );
};

export default StorageQrModal;
