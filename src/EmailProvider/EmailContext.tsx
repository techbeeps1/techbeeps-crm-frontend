import React, { createContext, useState, useEffect, ReactNode } from 'react';
import axios from 'axios';
import { chatApiPath, apiPath } from '../../apiPath';
import { getAvailableSettings } from '../utils/availableSettingsCache';

interface Notification {
    _id: string;
    message: string;
    unread: boolean;
    text: string;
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
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null;
    if (token && token !== 'null' && token !== 'undefined') {
        axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    } else {
        delete axios.defaults.headers.common['Authorization'];
    }
    const [notification, setNotification] = useState<Notification[]>([]);
    const [settings, setSettings] = useState<any>(null);


    const fetchUnreadMessages = async () => {
        try {
            const response = await axios.get(`${chatApiPath}/notifications`, { withCredentials: true });
            const fetchedNotifications: Notification[] = response.data;
            setNotification(fetchedNotifications);
        } catch (error) {
            console.error('Error fetching unread messages:', error);
        }
    };
    const fetchTemplates = async () => {
        try {
            const response = await getAvailableSettings();
            setSettings(response.data);
            console.log(response.data);
        } catch (error: any) {
            console.log(error.message);
        }
    }

    useEffect(() => {
        fetchTemplates();
        if (token) {
            fetchUnreadMessages();
        }
    }, [token]);

    return (
        <EmailContext.Provider value={{ settings,fetchTemplates, notification, setNotification, fetchUnreadMessages }}>
            {children}
        </EmailContext.Provider>
    );
};
