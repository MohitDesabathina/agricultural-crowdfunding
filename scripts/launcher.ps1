#requires -Version 7
$ErrorActionPreference='Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
if(Test-Path .runtime/fieldwork.sqlite){throw 'Use a fresh release copy for the launcher check'}
function Invoke-FieldworkLab([string]$route,[hashtable]$payload){
    Invoke-RestMethod "http://127.0.0.1:8781/$route" -Method Post -Headers @{'X-Fieldwork'='local'} -ContentType 'application/json' -Body ($payload|ConvertTo-Json -Depth 7 -Compress)
}
foreach ($phase in 'save','read'){
    $shell=Start-Process -FilePath $env:ComSpec -ArgumentList '/d /c run.bat' -WindowStyle Hidden -PassThru -RedirectStandardOutput ".runtime/$phase.out" -RedirectStandardError ".runtime/$phase.log"
    $child=$null
    try {
        $until=[datetime]::UtcNow.AddSeconds(90)
        do {
            Start-Sleep -Milliseconds 400
            if ($shell.HasExited -or [datetime]::UtcNow -gt $until){throw 'Launcher unavailable. Check port 8781.'}
            $child=Get-CimInstance Win32_Process -Filter "ParentProcessId=$($shell.Id) AND Name='node.exe'" |
                Where-Object {$_.ExecutablePath -eq (Resolve-Path '.tools/node-v24.22.3-win-x64/node.exe').Path -and $_.CommandLine.Contains('src/main.ts')}
        } until ($child -and (Select-String -Path ".runtime/$phase.out" -SimpleMatch 'Fieldwork lab' -Quiet))
        if ($phase -eq 'save'){
            Invoke-FieldworkLab action @{request='farm-test';action=@{kind='open';target=100}}|Out-Null
            Invoke-FieldworkLab action @{request='back-test';action=@{kind='back';actor=1;farm=1;amount=60}}|Out-Null
        }
        $state=Invoke-FieldworkLab state @{}
        if ($state.balance -ne 60 -or $state.farms[0].positions[0].stake -ne 60){throw 'Missing deposit'}
        Write-Output "PASS run.bat $phase and persisted contribution"
    } finally {
        if ($child -and !$shell.HasExited) {
            $running=Get-CimInstance Win32_Process -Filter "ProcessId=$($child.ProcessId)"
            if ($running.ParentProcessId -eq $shell.Id -and $running.CreationDate -eq $child.CreationDate){
                Stop-Process -Id $child.ProcessId
            }
        }
        if (!$shell.WaitForExit(5000)){Stop-Process -Id $shell.Id}
    }
}
