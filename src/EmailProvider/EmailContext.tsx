import React, { createContext, useState, useEffect, ReactNode } from 'react';
import axios from 'axios';
import { chatApiPath, apiPath } from '../../apiPath';
import { getAvailableSettings } from '../utils/availableSettingsCache';

interface Notification {
    _id: string;
    kind?: 'lead' | 'task' | 'invoice' | 'chat' | 'system';
    title?: string;
    message: string;
    unread?: boolean;
    read?: boolean;
    text: string;
    link?: string;
    actorName?: string;
    createdAt: string;
    sender: {
        _id: string;
        username: string;
    };
}
interface EmailContextType {
    settings: any;
    notification: Notification[];
    setNotification: React.Dispatch<React.SetStateAction<Notification[]>>;
    fetchUnreadMessages: () => Promise<void>;
    fetchTemplates: () => Promise<void>;
}

export const EmailContext = createContext<EmailContextType | null>(null);

interface EmailProviderProps {
    children: ReactNode;
}
export const EmailProvider: React.FC<EmailProviderProps> = ({ children }) => {
    const [notification, setNotification] = useState<Notification[]>([]);
    const [settings, setSettings] = useState<any>(null);

    const fetchUnreadMessages = async () => {
        const p = typeof window !== 'undefined' ? window.location.pathname : '';
        if (p === '/login' || p.startsWith('/quotes/accept') || p === '/thankyou') {
            return;
        }
        try {
            const response = await axios.get(`${apiPath}/api/notifications`, { withCredentials: true });
            const fetchedNotifications: Notification[] = Array.isArray(response.data) ? response.data : [];
            setNotification(fetchedNotifications);
        } catch (error: any) {
            if (error?.response?.status !== 401) {
                console.error('Error fetching unread notifications:', error);
            }
        }
    };
    const fetchTemplates = async () => {
        try {
            const response = await getAvailableSettings();
            setSettings(response.data);
        } catch (error: any) {
            console.log(error.message);
        }
    };

    useEffect(() => {
        fetchTemplates();
        fetchUnreadMessages();
        const interval = setInterval(fetchUnreadMessages, 20000);
        return () => clearInterval(interval);
    }, []);

    return (
        <EmailContext.Provider value={{ settings,fetchTemplates, notification, setNotification, fetchUnreadMessages }}>
            {children}
        </EmailContext.Provider>
    );
};
