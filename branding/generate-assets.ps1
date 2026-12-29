# Run from any directory with Windows PowerShell or PowerShell on Windows.
# Uses Windows System.Drawing; no npm packages are required.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = Split-Path $PSScriptRoot -Parent
$res = Join-Path $root 'android/app/src/main/res'
$assets = Join-Path $root 'ios/CookNote/Images.xcassets'
[xml]$svg = Get-Content (Join-Path $PSScriptRoot 'cooknote-mark.svg') -Raw
$shapes = $svg.DocumentElement.ChildNodes | Where-Object { $_.LocalName -eq 'path' }
$blue = [System.Drawing.ColorTranslator]::FromHtml('#2563EB')
$ink = [System.Drawing.ColorTranslator]::FromHtml('#141C30')

function Write-Utf8File([string]$path, [string]$content) {
  [System.IO.Directory]::CreateDirectory((Split-Path $path -Parent)) | Out-Null
  [System.IO.File]::WriteAllText($path, $content, (New-Object System.Text.UTF8Encoding($false)))
}

function New-MarkPath([string]$data) {
  $tokens = [regex]::Matches($data, '[MLQCZ]|-?\d+(?:\.\d+)?')
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $x = 0.0; $y = 0.0; $i = 0
  while ($i -lt $tokens.Count) {
    $command = $tokens[$i].Value; $i++
    switch ($command) {
      'M' { $x = [double]$tokens[$i].Value; $y = [double]$tokens[$i+1].Value; $i += 2; $path.StartFigure() }
      'L' { $nx = [double]$tokens[$i].Value; $ny = [double]$tokens[$i+1].Value; $i += 2; $path.AddLine([float]$x,[float]$y,[float]$nx,[float]$ny); $x = $nx; $y = $ny }
      'Q' {
        $cx = [double]$tokens[$i].Value; $cy = [double]$tokens[$i+1].Value
        $nx = [double]$tokens[$i+2].Value; $ny = [double]$tokens[$i+3].Value; $i += 4
        $path.AddBezier([float]$x,[float]$y,[float]($x + 2*($cx-$x)/3),[float]($y + 2*($cy-$y)/3),[float]($nx + 2*($cx-$nx)/3),[float]($ny + 2*($cy-$ny)/3),[float]$nx,[float]$ny)
        $x = $nx; $y = $ny
      }
      'C' {
        $a = [double]$tokens[$i].Value; $b = [double]$tokens[$i+1].Value
        $c = [double]$tokens[$i+2].Value; $d = [double]$tokens[$i+3].Value
        $nx = [double]$tokens[$i+4].Value; $ny = [double]$tokens[$i+5].Value; $i += 6
        $path.AddBezier([float]$x,[float]$y,[float]$a,[float]$b,[float]$c,[float]$d,[float]$nx,[float]$ny); $x = $nx; $y = $ny
      }
      'Z' { $path.CloseFigure() }
      default { throw "Unsupported SVG command $command" }
    }
  }
  return $path
}

function Draw-Mark($graphics) {
  foreach ($shape in $shapes) {
    $path = New-MarkPath ($shape.GetAttribute('d'))
    $fill = $shape.GetAttribute('fill')
    if ($fill -and $fill -ne 'none') {
      $brush = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml($fill))
      $graphics.FillPath($brush, $path); $brush.Dispose()
    }
    $stroke = $shape.GetAttribute('stroke')
    if ($stroke) {
      $pen = New-Object System.Drawing.Pen ([System.Drawing.ColorTranslator]::FromHtml($stroke)), ([float]$shape.GetAttribute('stroke-width'))
      $pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
      $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
      $pen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
      $graphics.DrawPath($pen, $path); $pen.Dispose()
    }
    $path.Dispose()
  }
}

function Draw-Tile($graphics, [bool]$round, [bool]$circle) {
  $brush = New-Object System.Drawing.SolidBrush $blue
  if ($round) {
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    if ($circle) { $path.AddEllipse(0,0,108,108) }
    else {
      $path.AddArc(0,0,40,40,180,90); $path.AddArc(68,0,40,40,270,90)
      $path.AddArc(68,68,40,40,0,90); $path.AddArc(0,68,40,40,90,90); $path.CloseFigure()
    }
    $graphics.FillPath($brush, $path); $path.Dispose()
  } else { $graphics.FillRectangle($brush, 0, 0, 108, 108) }
  $brush.Dispose(); Draw-Mark $graphics
}

function Save-Tile([string]$path, [int]$size, [bool]$round, [bool]$circle) {
  $large = $size * 2
  $bitmap = New-Object System.Drawing.Bitmap $large, $large
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.ScaleTransform([float]($large / 108), [float]($large / 108))
  Draw-Tile $graphics $round $circle
  $graphics.Dispose()
  if ($round) { $output = New-Object System.Drawing.Bitmap $size, $size }
  else { $output = New-Object System.Drawing.Bitmap $size, $size, ([System.Drawing.Imaging.PixelFormat]::Format24bppRgb) }
  $resize = [System.Drawing.Graphics]::FromImage($output)
  $resize.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $resize.DrawImage($bitmap, 0, 0, $size, $size)
  $resize.Dispose(); $bitmap.Dispose()
  [System.IO.Directory]::CreateDirectory((Split-Path $path -Parent)) | Out-Null
  $output.Save($path, [System.Drawing.Imaging.ImageFormat]::Png); $output.Dispose()
}

$densities = @{ mdpi=48; hdpi=72; xhdpi=96; xxhdpi=144; xxxhdpi=192 }
foreach ($density in $densities.Keys) {
  Save-Tile (Join-Path $res "mipmap-$density/ic_launcher.png") $densities[$density] $true $false
  Save-Tile (Join-Path $res "mipmap-$density/ic_launcher_round.png") $densities[$density] $true $true
}
Save-Tile (Join-Path $assets 'AppIcon.appiconset/AppIcon.png') 1024 $false $false
Save-Tile (Join-Path $assets 'CookNoteLaunch.imageset/mark.png') 256 $true $false

$vectorPaths = foreach ($shape in $shapes) {
  $fill = $shape.GetAttribute('fill'); $data = $shape.GetAttribute('d')
  if ($fill -eq 'none') {
    '    <path android:fillColor="#00000000" android:strokeColor="{0}" android:strokeWidth="{1}" android:strokeLineCap="round" android:strokeLineJoin="round" android:pathData="{2}" />' -f $shape.GetAttribute('stroke'), $shape.GetAttribute('stroke-width'), $data
  } else { '    <path android:fillColor="{0}" android:pathData="{1}" />' -f $fill, $data }
}
$vectorStart = '<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">'
Write-Utf8File (Join-Path $res 'drawable/cooknote_mark.xml') ($vectorStart + "`n" + ($vectorPaths -join "`n") + "`n</vector>`n")
$splashStart = '<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="288dp" android:height="288dp" android:viewportWidth="108" android:viewportHeight="108">'
$tile = '    <path android:fillColor="#2563EB" android:pathData="M 20 0 L 88 0 Q 108 0 108 20 L 108 88 Q 108 108 88 108 L 20 108 Q 0 108 0 88 L 0 20 Q 0 0 20 0 Z" />'
Write-Utf8File (Join-Path $res 'drawable/cooknote_splash_icon.xml') ($splashStart + "`n" + $tile + "`n" + ($vectorPaths -join "`n") + "`n</vector>`n")

function Save-Wordmark([string]$path, [bool]$lockup) {
  if ($lockup) { $w = 240; $h = 180 } else { $w = 200; $h = 80 }
  $bitmap = New-Object System.Drawing.Bitmap $w, $h
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  if ($lockup) {
    $state = $graphics.Save(); $graphics.TranslateTransform(78, 12); $graphics.ScaleTransform([float](84/108), [float](84/108))
    Draw-Tile $graphics $true $false; $graphics.Restore($state)
  }
  $font = New-Object System.Drawing.Font 'Segoe UI', ([float]28), ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
  $brush = New-Object System.Drawing.SolidBrush $ink
  $format = New-Object System.Drawing.StringFormat
  $format.Alignment = [System.Drawing.StringAlignment]::Center; $format.LineAlignment = [System.Drawing.StringAlignment]::Center
  $rect = if ($lockup) { New-Object System.Drawing.RectangleF 0, 96, $w, 50 } else { New-Object System.Drawing.RectangleF 0, 0, $w, $h }
  $graphics.DrawString('CookNote', $font, $brush, $rect, $format)
  $format.Dispose(); $brush.Dispose(); $font.Dispose(); $graphics.Dispose()
  [System.IO.Directory]::CreateDirectory((Split-Path $path -Parent)) | Out-Null
  $bitmap.Save($path, [System.Drawing.Imaging.ImageFormat]::Png); $bitmap.Dispose()
}
Save-Wordmark (Join-Path $res 'drawable-mdpi/cooknote_launch.png') $true
Save-Wordmark (Join-Path $res 'drawable-mdpi/cooknote_branding.png') $false
