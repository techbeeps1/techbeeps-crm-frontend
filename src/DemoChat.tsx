import { useContext, useEffect } from 'react';
import Chat from './Chat';
import { useNavigate } from 'react-router-dom';
import { UserContext } from './UserContext';

export default function DemoChat() {
  const navigate = useNavigate();
  const { id, userData } = useContext(UserContext) as any;
  const hasSession = Boolean(id || userData || (typeof localStorage !== 'undefined' && localStorage.getItem('user')));

  useEffect(() => {
    if (!hasSession) {
      navigate('/login');
    }
  }, [navigate, hasSession]);

  if (hasSession) {
    return (
      <div className="h-full w-full overflow-hidden">
        <Chat />
      </div>
    );
  }

  return null;
}

