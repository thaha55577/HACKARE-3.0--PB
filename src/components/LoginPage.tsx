import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import teamsData from '@/data/teams.json';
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

      // Determine email: accept either direct email input or team name mapped from bundled CSV data
      let email = '';
      let foundTeam: { teamNumber: string; teamName: string } | null = null;

      if (username.includes('@')) {
        email = username.trim().toLowerCase();
      } else {
        const normalize = (s: string) => s.replace(/\s+/g, '').toLowerCase();
        const key = normalize(username);
        const teamEntry = (teamsData as any)[key];
        if (!teamEntry) {
          toast.error('Team not found. Please enter your team email or exact team name as in the CSV.');
          setLoading(false);
          return;
        }
        email = teamEntry.email;
        foundTeam = { teamNumber: teamEntry.teamNumber, teamName: teamEntry.teamName };
      }

      console.log('Attempting login with email:', email);

      try {
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        console.log('Login successful (Firebase):', userCredential.user.email);

        localStorage.setItem('userRole', 'team');
        if (foundTeam) {
          localStorage.setItem('teamName', foundTeam.teamName);
          localStorage.setItem('teamNumber', foundTeam.teamNumber);
          toast.success(`Welcome, ${foundTeam.teamName}!`);
        } else {
          // If email was used directly, try to find matching team in bundled data
          const byEmail = Object.values(teamsData as any).find((t: any) => t.email === email);
          if (byEmail) {
            localStorage.setItem('teamName', (byEmail as any).teamName);
            localStorage.setItem('teamNumber', (byEmail as any).teamNumber);
            toast.success(`Welcome, ${(byEmail as any).teamName}!`);
          } else {
            localStorage.setItem('teamName', email);
            toast.success(`Welcome, ${email}!`);
          }
        }
        navigate('/participant');
        return;
      } catch (fbErr: any) {
        console.warn('Firebase login failed, attempting local fallback:', fbErr?.code || fbErr);

        // Fallback: validate against bundled teams.json
        const byEmail = Object.values(teamsData as any).find((t: any) => t.email === email);
        if (byEmail && (byEmail as any).password === password) {
          // Local auth success
          localStorage.setItem('userRole', 'team');
          localStorage.setItem('teamName', (byEmail as any).teamName);
          localStorage.setItem('teamNumber', (byEmail as any).teamNumber);
          toast.success(`Welcome (local): ${(byEmail as any).teamName}!`);
          navigate('/participant');
          return;
        }

        // If fallback failed, rethrow to be handled by outer catch
        throw fbErr;
      }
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
              <Label htmlFor="username">Email or Team Name</Label>
              <Input
                id="username"
                type="text"
                placeholder="Enter your team email or team name (as in CSV)"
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
