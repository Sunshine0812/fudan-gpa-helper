param(
 [Parameter(Mandatory=$true)][string]$Toolchain,
 [Parameter(Mandatory=$true)][string]$SignDir,
 [string]$Output
)
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
$project=(Get-Location).Path
if(!$Output){$Output=Join-Path (Split-Path $project -Parent) 'Fudan-GPA-Helper-Android-v4.0.0.apk'}
function Find-Tool($name){$file=Get-ChildItem -LiteralPath $Toolchain -Filter $name -File -Recurse | Select-Object -First 1;if(!$file){throw "Missing $name"};return $file.FullName}
$javac=Find-Tool 'javac.exe'; $jdk=Split-Path (Split-Path $javac -Parent) -Parent
$env:JAVA_HOME=$jdk;$env:Path=(Join-Path $jdk 'bin')+';'+$env:Path
$aapt=Find-Tool 'aapt2.exe';$d8=Find-Tool 'd8.bat';$zipalign=Find-Tool 'zipalign.exe';$signer=Find-Tool 'apksigner.bat';$platform=Find-Tool 'android.jar'
$work=Join-Path $project 'build'
New-Item -ItemType Directory -Path $work,(Join-Path $work 'classes'),(Join-Path $work 'dex') -Force | Out-Null
function Run($exe,[string[]]$arguments){& $exe @arguments;if($LASTEXITCODE -ne 0){throw "Failed: $exe ($LASTEXITCODE)"}}
Run $aapt @('compile','--dir','res','-o',"$work\resources.zip")
Run $aapt @('link','--manifest','AndroidManifest.xml','-I',$platform,'-A','assets','--min-sdk-version','26','--target-sdk-version','35','-o',"$work\unsigned.apk","$work\resources.zip")
$javaFiles=Get-ChildItem -LiteralPath 'src\org\fudangpa\helper' -Filter '*.java' -File | Select-Object -ExpandProperty FullName
Run $javac (@('-encoding','UTF-8','-source','8','-target','8','-classpath',$platform,'-d',"$work\classes")+$javaFiles)
Run (Join-Path $jdk 'bin\jar.exe') @('cf',"$work\classes.jar",'-C',"$work\classes",'.')
Run $d8 @('--lib',$platform,'--min-api','26','--output',"$work\dex","$work\classes.jar")
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive=[IO.Compression.ZipFile]::Open("$work\unsigned.apk",[IO.Compression.ZipArchiveMode]::Update)
try{[IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive,"$work\dex\classes.dex",'classes.dex',[IO.Compression.CompressionLevel]::Optimal)|Out-Null}finally{$archive.Dispose()}
Run $zipalign @('-p','-f','4',"$work\unsigned.apk","$work\aligned.apk")
New-Item -ItemType Directory -Path $SignDir -Force | Out-Null
$key=Join-Path $SignDir 'fudan-gpa-release.p12';$passFile=Join-Path $SignDir 'password.txt'
if(!(Test-Path -LiteralPath $key)){
 if(Test-Path -LiteralPath $passFile){throw 'Password exists but key missing'}
 $random=[Guid]::NewGuid().ToString('N')+[Guid]::NewGuid().ToString('N')
 [IO.File]::WriteAllText($passFile,$random)
 Run (Join-Path $jdk 'bin\keytool.exe') @('-genkeypair','-v','-keystore',$key,'-storetype','PKCS12','-storepass',$random,'-keypass',$random,'-alias','fudan-gpa-release','-keyalg','RSA','-keysize','3072','-validity','10000','-dname','CN=Fudan GPA Helper')
}
if(!(Test-Path -LiteralPath $passFile)){throw 'Signing key password missing'}
$pass=[IO.File]::ReadAllText($passFile)
Run $signer @('sign','--ks',$key,'--ks-key-alias','fudan-gpa-release','--ks-pass',"pass:$pass",'--key-pass',"pass:$pass",'--out',$Output,"$work\aligned.apk")
Run $signer @('verify','--verbose','--print-certs',$Output)
Run $zipalign @('-c','-p','4',$Output)
Get-Item -LiteralPath $Output | Select-Object Name,Length
