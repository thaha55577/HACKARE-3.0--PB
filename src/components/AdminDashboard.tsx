import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ref, onValue, set, remove } from 'firebase/database';
import { database, auth } from '@/lib/firebase';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import localTeams from '@/data/teams.json';
import { toast } from 'sonner';
import Papa from 'papaparse';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import JSZip from 'jszip';
import { LogOut, Upload, Download, Trash2 } from 'lucide-react';

interface Team {
  teamNumber: string;
  teamName: string;
  regNumber: string;
  name: string;
  residenceType: string;
  phoneNumber?: string;
  hostelName: string;
  roomNumber: string;
  wardenName: string;
  wardenPhone: string;
  selectedProblem?: string;
}

interface Problem {
  id: string;
  title: string;
  description: string;
  selectedBy: string[];
}

const AdminDashboard = () => {
  const navigate = useNavigate();
  const [teams, setTeams] = useState<Team[]>([]);
  const [problems, setProblems] = useState<Problem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const userRole = localStorage.getItem('userRole');
    if (userRole !== 'admin') {
      navigate('/login');
      return;
    }

    // Listen to teams
    const teamsRef = ref(database, 'teams');
    onValue(teamsRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const teamsList = Object.values(data) as Team[];
        setTeams(teamsList);
      }
    });

    // Listen to problems
    const problemsRef = ref(database, 'problems');
    onValue(problemsRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const problemsList = Object.values(data) as Problem[];
        setProblems(problemsList);
      }
    });
  }, [navigate]);

  const handleTeamCSVUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    try {
      Papa.parse(file, {
        header: true,
        complete: async (results) => {
          // Build a map of teams keyed by Team Number so that the first
          // occurrence (first row) becomes the team leader and later rows
          // for the same team do not overwrite it.
          const teamsMap: Record<string, Team> = {};
          for (const row of results.data as any[]) {
            if (!row['Team Number']) continue;

            const teamNumber = String(row['Team Number']);
            // Prefer first name token from the 'Name' column (team leader)
            const rawName = row['Name'];
            const firstName = rawName ? String(rawName).trim().split(/\s+/)[0] : '';

            // If we already have this team (from an earlier row), skip overwriting
            if (teamsMap[teamNumber]) continue;

            teamsMap[teamNumber] = {
              teamNumber: teamNumber,
              teamName: row['Team Name'],
              regNumber: row['Register Number'] ?? row['Reg Number'],
              name: firstName || (row['Name'] ?? ''),
              residenceType: row['Residence Type'],
              phoneNumber: row['Phone Number'] ?? '',
              hostelName: row['Hostel Name'],
              roomNumber: row['Room Number'],
              wardenName: row['Warden Name'],
              wardenPhone: row['Warden Phone'],
            };
          }

          // Persist teams and create one auth user per team
          let passwordCounter = 1;
          const teamEntries = Object.values(teamsMap);
          for (const teamData of teamEntries) {
            await set(ref(database, `teams/${teamData.teamNumber}`), teamData);
            try {
              const email = `${teamData.teamName.toLowerCase().replace(/\s+/g, '')}@hackare.team`;
              const password = `Hackare@${passwordCounter}`;
              await createUserWithEmailAndPassword(auth, email, password);
              passwordCounter++;
            } catch (error: any) {
              if (error.code !== 'auth/email-already-in-use') {
                console.error('Error creating user:', error);
              }
            }
          }

          toast.success(`${teamEntries.length} teams uploaded successfully!`);
          setLoading(false);
        },
        error: (error) => {
          toast.error('Error parsing CSV: ' + error.message);
          setLoading(false);
        },
      });
    } catch (error) {
      toast.error('Upload failed');
      setLoading(false);
    }
  };

  const handleProblemCSVUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    try {
      Papa.parse(file, {
        header: true,
        complete: async (results) => {
          for (const row of results.data as any[]) {
            if (!row['Problem ID']) continue;

            const problemData: Problem = {
              id: row['Problem ID'],
              title: row['Title'],
              description: row['Description'],
              selectedBy: [],
            };

            await set(ref(database, `problems/${row['Problem ID']}`), problemData);
          }
          toast.success(`${results.data.length} problems uploaded successfully!`);
          setLoading(false);
        },
        error: (error) => {
          toast.error('Error parsing CSV: ' + error.message);
          setLoading(false);
        },
      });
    } catch (error) {
      toast.error('Upload failed');
      setLoading(false);
    }
  };

  const downloadCSV = () => {
    const teamsWithProblemTitles = teams.map(team => ({
      ...team,
      selectedProblem: team.selectedProblem
        ? problems.find(p => p.id === team.selectedProblem)?.title || 'Unknown'
        : 'Not selected'
    }));
    const csv = Papa.unparse(teamsWithProblemTitles);
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hackare-teams.csv';
    a.click();
  };

  const downloadPDF = () => {
    const doc = new jsPDF();
    doc.text('Hackare Team Selections', 14, 15);
    
    autoTable(doc, {
      head: [['Team', 'Name', 'Selected Problem']],
      body: teams.map((team) => [
        team.teamName,
        team.name,
        team.selectedProblem
          ? problems.find(p => p.id === team.selectedProblem)?.title || 'Unknown'
          : 'Not selected',
      ]),
      startY: 25,
    });

    doc.save('hackare-teams.pdf');
  };

  const downloadZIP = async () => {
    const zip = new JSZip();
    
    // Add teams CSV
    const teamsCSV = Papa.unparse(teams);
    zip.file('hackare-teams.csv', teamsCSV);
    
    // Add problems CSV
    const problemsData = problems.map(p => ({
      'Problem ID': p.id,
      'Title': p.title,
      'Description': p.description,
      'Selected By': (p.selectedBy || []).join(', '),
      'Slots Left': 3 - (p.selectedBy?.length || 0)
    }));
    const problemsCSV = Papa.unparse(problemsData);
    zip.file('hackare-problems.csv', problemsCSV);
    
    // Add teams with selections detailed report
    const detailedReport = teams.map(team => ({
      ...team,
      'Selected Problem Title': team.selectedProblem 
        ? problems.find(p => p.id === team.selectedProblem)?.title || 'Unknown'
        : 'Not selected'
    }));
    const detailedCSV = Papa.unparse(detailedReport);
    zip.file('hackare-detailed-report.csv', detailedCSV);
    
    // Generate ZIP file
    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hackare-complete-data.zip';
    a.click();
    URL.revokeObjectURL(url);
    
    toast.success('ZIP file downloaded successfully');
  };

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  const clearAllData = async () => {
    if (confirm('Are you sure you want to delete all data?')) {
      await remove(ref(database, 'teams'));
      await remove(ref(database, 'problems'));
      toast.success('All data cleared');
    }
  };

  return (
    <div className="min-h-screen p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-4xl font-bold glow-text">Admin Dashboard</h1>
            <p className="text-muted-foreground mt-2">Manage Hackare teams and problems</p>
          </div>
          <Button variant="destructive" onClick={handleLogout}>
            <LogOut className="mr-2 h-4 w-4" />
            Logout
          </Button>
        </div>

        <Tabs defaultValue="upload" className="space-y-6">
          <TabsList className="glass-card">
            <TabsTrigger value="upload">Upload Data</TabsTrigger>
            <TabsTrigger value="view">View Teams</TabsTrigger>
            <TabsTrigger value="credentials">Credentials</TabsTrigger>
            <TabsTrigger value="problems">Problems Statements</TabsTrigger>
          </TabsList>

          <TabsContent value="upload" className="space-y-6">
            <Card className="glass-card border-glass-border">
              <CardHeader>
                <CardTitle>Upload Team CSV</CardTitle>
                <CardDescription>
                  Upload team list with format: Team Number, Team Name, Register Number, Name, Residence Type, Phone Number, Hostel Name, Room Number, Warden Name, Warden Phone
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <Input
                    type="file"
                    accept=".csv"
                    onChange={handleTeamCSVUpload}
                    disabled={loading}
                  />
                  {loading && <p className="text-sm text-muted-foreground">Processing...</p>}
                </div>
              </CardContent>
            </Card>

            <Card className="glass-card border-glass-border">
              <CardHeader>
                <CardTitle>Upload Problem Statements</CardTitle>
                <CardDescription>
                  Upload problems with format: Problem ID, Title, Description
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <Input
                    type="file"
                    accept=".csv"
                    onChange={handleProblemCSVUpload}
                    disabled={loading}
                  />
                </div>
              </CardContent>
            </Card>

            <Card className="glass-card border-glass-border">
              <CardHeader>
                <CardTitle>Danger Zone</CardTitle>
              </CardHeader>
              <CardContent>
                <Button variant="destructive" onClick={clearAllData}>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Clear All Data
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="view">
            <Card className="glass-card border-glass-border">
              <CardHeader>
                <div className="flex justify-between items-center">
                  <div>
                    <CardTitle>Team Selections</CardTitle>
                    <CardDescription>{teams.length} teams registered</CardDescription>
                  </div>
                  <div className="space-x-2">
                    <Button onClick={downloadCSV} variant="outline">
                      <Download className="mr-2 h-4 w-4" />
                      CSV
                    </Button>
                    <Button onClick={downloadPDF} variant="outline">
                      <Download className="mr-2 h-4 w-4" />
                      PDF
                    </Button>
                    <Button onClick={downloadZIP} variant="outline">
                      <Download className="mr-2 h-4 w-4" />
                      ZIP
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-glass-border">
                        <th className="text-left p-2">S.No</th>
                        <th className="text-left p-2">Team name </th>
                        <th className="text-left p-2">Leader Name</th>
                        <th className="text-left p-2">Reg No</th>
                        <th className="text-left p-2">Selected Problem</th>
                      </tr>
                    </thead>
                    
                    <tbody> 
                      {teams.map((team, index) => (
                        <tr key={team.teamNumber} className="border-b border-glass-border/50">
                          <td className="p-2">{index + 1}</td>
                          <td className="p-2">{team.teamName}</td>
                          <td className="p-2">{team.name}</td>
                          <td className="p-2">{team.regNumber}</td>
                          <td className="p-2">
                            {team.selectedProblem
                              ? problems.find(p => p.id === team.selectedProblem)?.title || '—'
                              : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="credentials">
            <Card className="glass-card border-glass-border">
              <CardHeader>
                <div className="flex justify-between items-center">
                  <div>
                    <CardTitle>Credentials (Local & Firebase)</CardTitle>
                    <CardDescription>Show usernames/emails and passwords from local CSV and Realtime DB</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="mb-4 text-sm text-yellow-500">
                  Warning: passwords are stored in plaintext for convenience. This is insecure. Remove plaintext passwords after importing to Firebase Auth.
                </div>

                <div className="mb-6">
                  <h3 className="font-semibold mb-2">Local (src/data/teams.json)</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-glass-border">
                          <th className="text-left p-2">Key</th>
                          <th className="text-left p-2">Team Name</th>
                          <th className="text-left p-2">Email</th>
                          <th className="text-left p-2">Password</th>
                        </tr>
                      </thead>
                      <tbody>
                        {Object.entries(localTeams).map(([key, t]: any) => (
                          <tr key={key} className="border-b border-glass-border/50">
                            <td className="p-2">{key}</td>
                            <td className="p-2">{t.teamName}</td>
                            <td className="p-2">{t.email}</td>
                            <td className="p-2">{t.password}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <h3 className="font-semibold mb-2">Firebase Realtime Database (teams)</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-glass-border">
                          <th className="text-left p-2">Team Number</th>
                          <th className="text-left p-2">Team Name</th>
                          <th className="text-left p-2">Email</th>
                          <th className="text-left p-2">Password</th>
                        </tr>
                      </thead>
                      <tbody>
                        {teams.map((team) => (
                          <tr key={team.teamNumber} className="border-b border-glass-border/50">
                            <td className="p-2">{team.teamNumber}</td>
                            <td className="p-2">{team.teamName}</td>
                            <td className="p-2">{(team as any).email || ''}</td>
                            <td className="p-2">{(team as any).password || ''}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="problems">
            <div className="grid gap-4">
              {problems.map((problem) => (
                <Card key={problem.id} className="glass-card border-glass-border">
                  <CardHeader>
                    <CardTitle>{problem.title}</CardTitle>
                    <CardDescription>{problem.description}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground">
                      Selected by: {problem.selectedBy?.length || 0} / 3 teams
                    </p>
                    {problem.selectedBy && problem.selectedBy.length > 0 && (
                      <div className="mt-2">
                        <p className="text-sm font-medium">Teams:</p>
                        <ul className="list-disc list-inside text-sm text-muted-foreground">
                          {problem.selectedBy.map((team, idx) => (
                            <li key={idx}>{team}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default AdminDashboard;
