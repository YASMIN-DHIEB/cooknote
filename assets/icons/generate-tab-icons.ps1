# Generates transparent 24 dp tab icons at 1x, 2x and 3x for React Native.
# Run on Windows with PowerShell: .\assets\icons\generate-tab-icons.ps1
Add-Type -AssemblyName System.Drawing

function New-IconPath {
  $path = [System.Drawing.Drawing2D.GraphicsPath]::new()
  $path.FillMode = [System.Drawing.Drawing2D.FillMode]::Alternate
  return $path
}

function Add-IconLine($path, [single]$x1, [single]$y1, [single]$x2, [single]$y2) {
  $path.AddLine($x1, $y1, $x2, $y2)
}

function Add-IconPolygon($path, [single[]]$coordinates) {
  $points = [System.Drawing.PointF[]]::new($coordinates.Length / 2)
  for ($index = 0; $index -lt $points.Length; $index++) {
    $points[$index] = [System.Drawing.PointF]::new($coordinates[2 * $index], $coordinates[2 * $index + 1])
  }
  $path.AddPolygon($points)
}

function Add-IconRoundRect($path, [single]$x, [single]$y, [single]$width, [single]$height, [single]$radius) {
  $diameter = $radius * 2
  $path.StartFigure()
  $path.AddArc($x, $y, $diameter, $diameter, 180, 90)
  $path.AddArc(($x + $width - $diameter), $y, $diameter, $diameter, 270, 90)
  $path.AddArc(($x + $width - $diameter), ($y + $height - $diameter), $diameter, $diameter, 0, 90)
  $path.AddArc($x, ($y + $height - $diameter), $diameter, $diameter, 90, 90)
  $path.CloseFigure()
}

function New-TabIconPath([string]$name, [bool]$focused) {
  $path = New-IconPath
  switch ($name) {
    'discover' {
      $path.AddEllipse(3, 3, 18, 18)
      Add-IconPolygon $path @(15.9, 8.1, 13.6, 13.6, 8.1, 15.9, 10.4, 10.4)
    }
    'recipes' {
      $path.StartFigure()
      $path.AddBezier(3, 5.5, 6, 4.4, 9.5, 4.6, 12, 6.6)
      $path.AddBezier(12, 6.6, 14.5, 4.6, 18, 4.4, 21, 5.5)
      $path.AddLine(21, 5.5, 21, 18.5)
      $path.AddBezier(21, 18.5, 17.8, 17.4, 14.6, 17.7, 12, 19.5)
      $path.AddBezier(12, 19.5, 9.4, 17.7, 6.2, 17.4, 3, 18.5)
      $path.CloseFigure()
      if ($focused) {
        Add-IconRoundRect $path 11.25 7.5 1.5 9.5 0.7
      } else {
        $path.StartFigure()
        Add-IconLine $path 12 6.6 12 19.5
      }
    }
    'shopping' {
      Add-IconPolygon $path @(3.2, 10, 20.8, 10, 18.5, 19.5, 5.5, 19.5)
      if ($focused) {
        Add-IconRoundRect $path 8 12 1.5 5.5 0.7
        Add-IconRoundRect $path 14.5 12 1.5 5.5 0.7
      } else {
        $path.StartFigure()
        Add-IconLine $path 9 13 9.5 17
        $path.StartFigure()
        Add-IconLine $path 15 13 14.5 17
      }
      $path.StartFigure()
      Add-IconLine $path 7 10 10 5
      $path.StartFigure()
      Add-IconLine $path 17 10 14 5
    }
    'journal' {
      Add-IconRoundRect $path 5 3 15 18 2.5
      if ($focused) {
        Add-IconRoundRect $path 9 7 1.5 10 0.7
        Add-IconRoundRect $path 12 8 5 1.5 0.7
        Add-IconRoundRect $path 12 12 5 1.5 0.7
      } else {
        $path.StartFigure()
        Add-IconLine $path 9 3 9 21
        $path.StartFigure()
        Add-IconLine $path 12 9 17 9
        $path.StartFigure()
        Add-IconLine $path 12 13 17 13
      }
    }
  }
  return $path
}

function Save-TabIcon([string]$name, [bool]$focused, [int]$scale) {
  # Render at four times the target resolution before downsampling.
  $size = 24 * $scale
  $large = [System.Drawing.Bitmap]::new(($size * 4), ($size * 4), [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $graphics = [System.Drawing.Graphics]::FromImage($large)
  $path = New-TabIconPath $name $focused
  $brush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::White)
  $pen = [System.Drawing.Pen]::new([System.Drawing.Color]::White, 1.8)
  $pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $pen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.ScaleTransform(($size / 24 * 4), ($size / 24 * 4))
  if ($focused) {
    # Handles remain strokes while the basket body uses a filled silhouette.
    $graphics.FillPath($brush, $path)
    if ($name -eq 'shopping') {
      $handle = New-IconPath
      Add-IconLine $handle 7 10 10 5
      $handle.StartFigure()
      Add-IconLine $handle 17 10 14 5
      $graphics.DrawPath($pen, $handle)
      $handle.Dispose()
    }
  } else {
    $graphics.DrawPath($pen, $path)
  }
  $graphics.Dispose()
  $output = [System.Drawing.Bitmap]::new($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $resize = [System.Drawing.Graphics]::FromImage($output)
  $resize.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $resize.DrawImage($large, 0, 0, $size, $size)
  $suffix = if ($focused) { 'active' } else { 'inactive' }
  $density = if ($scale -eq 1) { '' } else { "@${scale}x" }
  $file = Join-Path $PSScriptRoot "$name-$suffix$density.png"
  $output.Save($file, [System.Drawing.Imaging.ImageFormat]::Png)
  $resize.Dispose(); $output.Dispose(); $large.Dispose(); $path.Dispose(); $brush.Dispose(); $pen.Dispose()
}

foreach ($name in @('discover', 'recipes', 'shopping', 'journal')) {
  foreach ($focused in @($false, $true)) {
    foreach ($scale in @(1, 2, 3)) { Save-TabIcon $name $focused $scale }
  }
}
