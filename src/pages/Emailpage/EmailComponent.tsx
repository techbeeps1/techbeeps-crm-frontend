import React, { useState, useEffect } from 'react';
import { Typography, TablePagination } from '@mui/material';
import axios from 'axios';
import { apiPath } from '../../../apiPath';
import EmailItem from '../../components/EmailList';
import AccessibleDialog from '../../components/common/AccessibleDialog';
import { toast } from 'react-toastify';
import { 
  MdSearch, 
  MdInbox, 
  MdSend, 
  MdDrafts, 
  MdDeleteOutline, 
  MdReportGmailerrorred,
  MdMailOutline,
  MdRefresh,
  MdEdit
} from 'react-icons/md';

const EmailLayout = ({ customerId, offerId }: any) => {
  const [emails, setEmails] = useState([]);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [totalEmails, setTotalEmails] = useState(0);
  const [activeFolder, setActiveFolder] = useState('Inbox');

  // Compose Email with Templates state
  const [composeOpen, setComposeOpen] = useState(false);
  const [templates, setTemplates] = useState<any[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);

  const openComposeModal = async () => {
    setComposeOpen(true);
    try {
      const token = localStorage.getItem('token');
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const requests: Promise<any>[] = [
        axios.get(`${apiPath}/api/reporting`, { headers }).catch(() => null),
      ];
      if (customerId && !recipientEmail) {
        requests.push(
          axios.post(`${apiPath}/customer/customerdetial`, { id: customerId }, { headers }).catch(() => null),
        );
      }
      const [tplRes, custRes] = await Promise.all(requests);
      const rawTemplates = tplRes?.data?.reportingList || tplRes?.data?.data || tplRes?.data || [];
      setTemplates(Array.isArray(rawTemplates) ? rawTemplates : []);
      if (custRes?.data?.customer?.email) {
        setRecipientEmail(custRes.data.customer.email);
      }
    } catch (err) {
      console.error('Error loading compose data:', err);
    }
  };

  const handleSelectTemplate = (tplId: string) => {
    setSelectedTemplateId(tplId);
    if (!tplId) return;
    const tpl = templates.find((t: any) => String(t._id) === String(tplId));
    if (tpl) {
      if (tpl.subject || tpl.title || tpl.name) {
        setComposeSubject(tpl.subject || tpl.title || tpl.name || '');
      }
      const rawContent = tpl.htmlContent || tpl.content || tpl.body || tpl.html || '';
      if (rawContent) {
        setComposeBody(rawContent);
      }
    }
  };

  const handleSendComposeEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientEmail.trim()) {
      toast.error('Recipient email address is required.');
      return;
    }
    if (!composeSubject.trim()) {
      toast.error('Email subject is required.');
      return;
    }
    if (!composeBody.trim()) {
      toast.error('Email message body is required.');
      return;
    }
    setSendingEmail(true);
    try {
      const token = localStorage.getItem('token');
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const htmlBody = /<[a-z][\s\S]*>/i.test(composeBody)
        ? composeBody
        : `<div style="white-space: pre-wrap;">${composeBody.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</div>`;
      await axios.post(
        `${apiPath}/email/send_email`,
        {
          customerId,
          emailTemplateId: selectedTemplateId || undefined,
          subject: composeSubject.trim(),
          customHtml: htmlBody,
          eventType: 'GENERAL_COMMUNICATION',
          extraData: { email: recipientEmail.trim() },
        },
        { headers },
      );
      toast.success('Email sent successfully.');
      setComposeOpen(false);
      setSelectedTemplateId('');
      setComposeSubject('');
      setComposeBody('');
      fetchEmails(0, rowsPerPage, searchQuery);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.response?.data?.msg || 'Failed to send email');
    } finally {
      setSendingEmail(false);
    }
  };

  const fetchEmails = async (page: number, rowsPerPage: number, query: string) => {
    setLoading(true);
    try {
      const response = await axios.get(`${apiPath}/api/emails`, {
        params: {
          page: page + 1,
          rowsPerPage,
          search: query,
          customerId: customerId,
          offerId: offerId
        }
      });
      setEmails(response.data.emails || []);
      setTotalEmails(response.data.totalEmails || 0);
    } catch (error) {
      console.error("Error fetching emails", error);
    }
    setLoading(false);
  };

  const handleChangePage = (event: any, newPage: number) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event: React.ChangeEvent<HTMLInputElement>) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  const handleSideButtonClick = (folder: string) => {
    setActiveFolder(folder);
    console.log(folder);
  };

  const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(event.target.value);
    fetchEmails(0, rowsPerPage, event.target.value);
  };

  useEffect(() => {
    fetchEmails(page, rowsPerPage, searchQuery);
  }, [page, rowsPerPage, searchQuery]);

  const folderIcons: Record<string, any> = {
    'Inbox': <MdInbox className="w-5 h-5" />,
    'Sent': <MdSend className="w-5 h-5" />,
    'Concepts': <MdDrafts className="w-5 h-5" />,
    'Waste paper basket': <MdDeleteOutline className="w-5 h-5" />,
    'Spam': <MdReportGmailerrorred className="w-5 h-5" />
  };

  return (
    <div className="w-full max-w-6xl mx-auto py-2 px-1 sm:px-4">
      {/* Top Search & Stats Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 mb-5 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
            <MdMailOutline className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">Email Messages</h2>
            <p className="text-xs text-slate-500 mt-0.5">Inbox, sent communications and correspondence</p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          {/* Search bar */}
          <div className="relative flex-1 sm:w-72">
            <MdSearch className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={handleSearchChange}
              placeholder="Search by subject or sender..."
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-medium"
            />
          </div>

          <div className="px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 whitespace-nowrap">
            {totalEmails} {totalEmails === 1 ? 'Email' : 'Emails'}
          </div>

          <button
            type="button"
            onClick={openComposeModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold shadow-sm transition-all whitespace-nowrap cursor-pointer"
          >
            <MdEdit className="w-4 h-4" />
            <span>Compose</span>
          </button>

          <button
            onClick={() => fetchEmails(page, rowsPerPage, searchQuery)}
            className="p-2.5 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 border border-slate-200 transition-all"
            title="Refresh emails"
          >
            <MdRefresh className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-5">
        {/* Sidebar for standalone mode */}
        {!customerId && (
          <div className="w-full md:w-60 bg-white rounded-2xl border border-slate-200/80 p-3 shadow-sm flex flex-col space-y-1">
            {['Inbox', 'Sent', 'Concepts', 'Waste paper basket', 'Spam'].map((folder) => {
              const isActive = activeFolder === folder;
              return (
                <button
                  key={folder}
                  onClick={() => handleSideButtonClick(folder)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all text-left ${
                    isActive 
                      ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/20' 
                      : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                  }`}
                >
                  <span className={isActive ? 'text-white' : 'text-slate-400'}>
                    {folderIcons[folder] || <MdInbox className="w-5 h-5" />}
                  </span>
                  <span>{folder === 'Waste paper basket' ? 'Trash' : folder}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Email List container */}
        <div className="flex-1 bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden flex flex-col">
          {/* Table Header */}
          <div className="grid grid-cols-12 gap-3 px-6 py-3.5 bg-slate-50/80 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <div className="col-span-1 text-center">Type</div>
            <div className="col-span-8 sm:col-span-8">Subject & Content</div>
            <div className="col-span-3 text-right">Date / Time</div>
          </div>

          {/* Email Items or Empty / Loading */}
          <div className="divide-y divide-slate-100 flex-1">
            {loading ? (
              <div className="py-16 text-center">
                <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
                <p className="text-xs font-medium text-slate-500">Loading emails...</p>
              </div>
            ) : emails && emails.filter(email => email !== null).length > 0 ? (
              emails.filter(email => email !== null).map((email: any, index) => (
                <EmailItem
                  key={email._id || index}
                  fetchEmails={() => fetchEmails(page, rowsPerPage, searchQuery)}
                  id={email._id}
                  recived_from={email.from}
                  subject={email.subject}
                  message={email.htmlContent}
                  time={email.sentAt}
                  recipient={email.recipient}
                  status={email.status}
                  errorReason={email.errorReason}
                  deliveredAt={email.deliveredAt}
                  bouncedAt={email.bouncedAt}
                  bounceType={email.bounceType}
                />
              ))
            ) : (
              <div className="py-16 text-center">
                <div className="w-14 h-14 rounded-2xl bg-slate-50 text-slate-400 flex items-center justify-center mx-auto mb-3 border border-slate-200/60">
                  <MdMailOutline className="w-7 h-7" />
                </div>
                <h4 className="text-sm font-bold text-slate-800 mb-1">No emails found</h4>
                <p className="text-xs text-slate-400 max-w-xs mx-auto">
                  {searchQuery ? "No emails matching your search query." : "There are no email conversations recorded for this customer."}
                </p>
              </div>
            )}
          </div>

          {/* Pagination */}
          <div className="border-t border-slate-100 bg-slate-50/50 px-4">
            <TablePagination
              rowsPerPageOptions={[5, 10, 25]}
              component="div"
              count={totalEmails}
              rowsPerPage={rowsPerPage}
              page={page}
              onPageChange={handleChangePage}
              onRowsPerPageChange={handleChangeRowsPerPage}
              sx={{
                border: 'none',
                '.MuiTablePagination-selectLabel, .MuiTablePagination-displayedRows': {
                  fontSize: '12px',
                  fontWeight: 600,
                  color: '#64748b',
                },
                '.MuiTablePagination-select': {
                  fontSize: '12px',
                  fontWeight: 600,
                  borderRadius: '8px',
                  padding: '4px 8px',
                }
              }}
            />
          </div>
        </div>
      </div>

      {/* Compose Email Modal */}
      <AccessibleDialog
        open={composeOpen}
        onClose={() => !sendingEmail && setComposeOpen(false)}
        title="Compose Email"
        description="Send an email directly to this customer using a template or custom message."
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSendComposeEmail} className="space-y-4">
          <div>
            <label
              htmlFor="compose-email-to"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
            >
              Recipient Email <span className="text-rose-500">*</span>
            </label>
            <input
              id="compose-email-to"
              type="email"
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              placeholder="customer@example.com"
              className="w-full rounded-xl border border-slate-300 dark:border-strokedark bg-white dark:bg-meta-4 px-3.5 py-2 text-sm text-slate-800 dark:text-white focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div>
            <label
              htmlFor="compose-email-template"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
            >
              Email Template (Optional)
            </label>
            <select
              id="compose-email-template"
              value={selectedTemplateId}
              onChange={(e) => handleSelectTemplate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-strokedark bg-white dark:bg-meta-4 px-3.5 py-2 text-sm text-slate-800 dark:text-white focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
            >
              <option value="">-- Custom Message (No Template) --</option>
              {templates.map((tpl: any) => (
                <option key={tpl._id} value={tpl._id}>
                  {tpl.name || tpl.title || tpl.subject || 'Untitled Template'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="compose-email-subject"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
            >
              Subject <span className="text-rose-500">*</span>
            </label>
            <input
              id="compose-email-subject"
              type="text"
              value={composeSubject}
              onChange={(e) => setComposeSubject(e.target.value)}
              placeholder="Enter email subject..."
              className="w-full rounded-xl border border-slate-300 dark:border-strokedark bg-white dark:bg-meta-4 px-3.5 py-2 text-sm text-slate-800 dark:text-white focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div>
            <label
              htmlFor="compose-email-body"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
            >
              Message <span className="text-rose-500">*</span>
            </label>
            <textarea
              id="compose-email-body"
              rows={6}
              value={composeBody}
              onChange={(e) => setComposeBody(e.target.value)}
              placeholder="Write your message or select a template above..."
              className="w-full rounded-xl border border-slate-300 dark:border-strokedark bg-white dark:bg-meta-4 px-3.5 py-2.5 text-sm text-slate-800 dark:text-white focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 resize-y"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-strokedark">
            <button
              type="button"
              disabled={sendingEmail}
              onClick={() => setComposeOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-strokedark text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={sendingEmail}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold shadow-sm disabled:opacity-50 transition cursor-pointer"
            >
              <MdSend className="w-4 h-4" />
              <span>{sendingEmail ? 'Sending...' : 'Send Email'}</span>
            </button>
          </div>
        </form>
      </AccessibleDialog>
    </div>
  );
};

export default EmailLayout;
