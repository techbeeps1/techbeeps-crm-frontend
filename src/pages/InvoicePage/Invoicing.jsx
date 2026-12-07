import React, { useContext, useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Checkbox,
  FormControlLabel,
  IconButton,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import { apiPath } from '../../../apiPath';
import { toast } from 'react-toastify';
import { EmailContext } from '../../EmailProvider/EmailContext';
import DatePickerComponent from '../../common/Datepicker';
import { formatDateOnly } from '../../utils/timezoneUtil';

const InvoicePopup = ({ type, index, date, open, onClose, SendInvoice, expireDate, status, recipientEmail = '' }) => {
  const formattedDate = date ? formatDateOnly(date, 'YYYY-MM-DD') : '';
  const formattedExpireDate = expireDate ? formatDateOnly(expireDate, 'YYYY-MM-DD') : '';
  const statusLower = String(status || '').trim().toLowerCase();
  const isFinalizedInvoice =
    type !== 'quote' &&
    ['sent', 'paid', 'partially paid', 'partially_paid', 'completed', 'overdue'].includes(statusLower);
  const isLockedQuote =
    type === 'quote' &&
    ['sent', 'accepted', 'rejected', 'declined', 'revoked', 'superseded'].includes(statusLower);

  const {
    control,
    handleSubmit,
    watch, setValue,
    formState: { errors },
  } = useForm({
    defaultValues: {
      date: "",
      expire_date: '',
      sendImmediately: false,
      additionalEmails: '',
    },
  });
  const { Id } = useParams();
  const { settings } = useContext(EmailContext);
  const sendImmediately = watch('sendImmediately');

  const handleInvoice = async (data) => {
    try {
      if (!isFinalizedInvoice) {
        const payload = {
          date: data.date,
          dueDate: data.expire_date || data.dueDate,
          expire_date: data.expire_date || data.dueDate,
        };
        await axios.post(`${apiPath}/invoice/update/${Id}`, payload);
      }
      if (data.sendImmediately && typeof SendInvoice === 'function') {
        const tplId = status === 'Sent' ? settings?.emailTemplates?.invoiceReminder : settings?.emailTemplates?.invoice;
        await SendInvoice(tplId, data.additionalEmails || '');
      } else {
        onClose();
      }
    } catch (error) {
      console.error('Error updating invoice:', error);
      toast.error(error?.response?.data?.message || error?.response?.data?.msg || error.message || 'Failed to send invoice');
    }
  };
  const handleQuote = async (data) => {
    try {
      const nextExpire = data.expire_date ? formatDateOnly(data.expire_date, 'YYYY-MM-DD') : '';
      const datesChanged = (data.date && data.date !== formattedDate) || (nextExpire && nextExpire !== formattedExpireDate);
      if (!isLockedQuote && datesChanged) {
        const payload = {
          date: data.date,
          dueDate: data.expire_date || data.dueDate,
          expire_date: data.expire_date || data.dueDate,
        };
        await axios.post(`${apiPath}/finance/update/${Id}`, payload);
      }
      if (data.sendImmediately && typeof SendInvoice === 'function') {
        const tplId = status === 'Sent' ? settings?.emailTemplates?.quoteReminders : settings?.emailTemplates?.quote;
        await SendInvoice(tplId, data.additionalEmails || '');
      } else {
        onClose();
      }
    } catch (error) {
      console.error('Error updating quote:', error);
      toast.error(error?.response?.data?.message || error?.response?.data?.msg || error.message || 'Failed to send quotation');
    }
  };

  useEffect(() => {
    setValue('date', formattedDate);
    setValue('expire_date', formattedExpireDate);
  }, [date, expireDate, formattedDate, formattedExpireDate, setValue]);


  const onSubmit = (data) => {
    type === 'quote' ? handleQuote(data) : handleInvoice(data);
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <div className="p-4">
        <DialogTitle className="flex justify-between items-center">
          <h2 className='text-2xl text-primary font-bold'>
            Complete {type} concept # {index && index}
          </h2>
          <IconButton edge="end" color="inherit" onClick={onClose} aria-label="close">
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogContent className="space-y-6">
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
              <span className="font-semibold">Recipient (To): </span>
              <span>{recipientEmail || 'No customer email on file'}</span>
            </div>
            <Controller
              name="additionalEmails"
              control={control}
              rules={{
                validate: (val) => {
                  if (!val || !val.trim()) return true;
                  const emails = val.split(/[,;]/).map((s) => s.trim()).filter(Boolean);
                  const ok = emails.every((em) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em));
                  return ok || 'Enter valid CC email addresses separated by commas';
                },
              }}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="CC / Additional Email(s)"
                  placeholder="cc1@example.com, cc2@example.com"
                  variant="outlined"
                  size="small"
                  fullWidth
                  error={!!errors.additionalEmails}
                  helperText={errors.additionalEmails?.message || 'Optional comma-separated CC recipients'}
                />
              )}
            />
            <DatePickerComponent
              control={control}
              name="date"
              label="Invoice date"
              rules={{ required: "Invoice date is required" }}
              errors={errors}
              disabled={true}
              minDate={new Date()}
            />
            <DatePickerComponent
              control={control}
              name="expire_date"
              label="Expiry date"
              rules={{ required: "Expiry date is required" }}
              errors={errors}
              disabled={isFinalizedInvoice || isLockedQuote}
              minDate={new Date()}
            />
            <Controller
              name="sendImmediately"
              control={control}
              render={({ field }) => (
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={Boolean(field.value)}
                      onChange={(e) => field.onChange(e.target.checked)}
                      color="primary"
                    />
                  }
                  label="Send immediately"
                />
              )}
            />
            <DialogActions className="space-x-3">
              <Button onClick={onClose} variant='outlined' className="text-gray-600">
                Cancel
              </Button>
              <Button type="submit" variant="contained" color="primary">
                {sendImmediately ? 'Send' : 'Save Without Sending'}
              </Button>
            </DialogActions>
          </DialogContent>
        </form>
      </div>
    </Dialog>
  );
};

export default InvoicePopup;
