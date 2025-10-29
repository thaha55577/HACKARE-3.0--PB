import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { ref, get } from 'firebase/database';
import { auth, database } from '@/lib/firebase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import acmLogo from '@/assets/acm-logo.png';

const ADMIN_CREDENTIALS = {
  username: '99230040469',
  password: 'Thaha@555',
};

const LoginPage = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Check for admin credentials
      if (username === ADMIN_CREDENTIALS.username && password === ADMIN_CREDENTIALS.password) {
        localStorage.setItem('userRole', 'admin');
        localStorage.setItem('username', username);
        toast.success('Welcome, Admin!');
        navigate('/admin');
        return;
      }

      // First, search for team by team name in the database
      const teamsRef = ref(database, 'teams');
      const teamsSnapshot = await get(teamsRef);
      const teamsData = teamsSnapshot.val();
      
      let teamNumber = null;
      let teamData = null;
      
      // Find the team by team name
      for (const [number, team] of Object.entries(teamsData || {})) {
        if (team.teamName.toLowerCase() === username.toLowerCase()) {
          teamNumber = number;
          teamData = team;
          break;
        }
      }

      if (!teamNumber) {
        toast.error('Team not found. Please enter your exact team name as registered.');
        setLoading(false);
        return;
      }

      // Try team login with Firebase using team number
      const email = `${teamNumber.toLowerCase().replace(/\s+/g, '')}@hackare.team`;
      console.log('Attempting login with:', { email }); // Debug log

      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      console.log('Login successful:', userCredential.user.email); // Debug log

      localStorage.setItem('userRole', 'team');
      localStorage.setItem('teamName', teamData.teamName);
      localStorage.setItem('teamNumber', teamNumber);
      toast.success(`Welcome, ${teamData.teamName}!`);
      navigate('/participant');
    } catch (error: any) {
      console.error('Detailed login error:', error);
      if (error.code === 'auth/user-not-found' || error.code === 'auth/invalid-credential') {
        toast.error(`Team "${username}" not found or invalid credentials. Please make sure:\n1. Your team name is exactly as registered\n2. Your password is in the format Hackare@<team_number>`);
      } else if (error.code === 'auth/wrong-password') {
        toast.error('Incorrect password. The password format is Hackare@<team_number>');
      } else {
        toast.error(`Login failed: ${error.code} - ${error.message}`);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="glass-card rounded-2xl p-8 animate-fade-in">
          <div className="flex flex-col items-center mb-8">
            <img src={acmLogo} alt="ACM KARE" className="w-24 h-24 mb-4" />
            <h1 className="text-3xl font-bold text-center glow-text mb-2">
              HACKARE-3.0
            </h1>
            <p className="text-muted-foreground text-center">
              Problem Statement Selection Portal
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="username">Team Name</Label>
              <Input
                id="username"
                type="text"
                placeholder="Enter your team name"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="glass-card"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="glass-card"
              />
            </div>

            <Button
              type="submit"
              className="w-full bg-primary hover:bg-primary/90 text-primary-foreground"
              disabled={loading}
            >
              {loading ? 'Logging in...' : 'Login'}
            </Button>
          </form>

          <div className="mt-6 text-center text-sm text-muted-foreground">
            <p>ACM KARE</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
