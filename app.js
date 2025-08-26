let etfs = []; 
let pathsChart, distChart;
const fmt = new Intl.NumberFormat("it-IT",{style:"currency",currency:"EUR"});

// Asset class correlation (semplificata)
const assetCorr = {
  "Azionario USA": {"Azionario USA":1,"Azionario Europa":0.8,"Obbligazioni Governative":0.1,"Obbligazioni Corporate":0.2,"Mercati Emergenti":0.7,"Giappone":0.6,"Bitcoin":0.3},
  "Azionario Europa": {"Azionario USA":0.8,"Azionario Europa":1,"Obbligazioni Governative":0.1,"Obbligazioni Corporate":0.2,"Mercati Emergenti":0.6,"Giappone":0.7,"Bitcoin":0.3},
  "Obbligazioni Governative": {"Azionario USA":0.1,"Azionario Europa":0.1,"Obbligazioni Governative":1,"Obbligazioni Corporate":0.6,"Mercati Emergenti":0.1,"Giappone":0.1,"Bitcoin":0},
  "Obbligazioni Corporate":{"Azionario USA":0.2,"Azionario Europa":0.2,"Obbligazioni Governative":0.6,"Obbligazioni Corporate":1,"Mercati Emergenti":0.2,"Giappone":0.1,"Bitcoin":0},
  "Mercati Emergenti":{"Azionario USA":0.7,"Azionario Europa":0.6,"Obbligazioni Governative":0.1,"Obbligazioni Corporate":0.2,"Mercati Emergenti":1,"Giappone":0.6,"Bitcoin":0.4},
  "Giappone":{"Azionario USA":0.6,"Azionario Europa":0.7,"Obbligazioni Governative":0.1,"Obbligazioni Corporate":0.1,"Mercati Emergenti":0.6,"Giappone":1,"Bitcoin":0.3},
  "Bitcoin":{"Azionario USA":0.3,"Azionario Europa":0.3,"Obbligazioni Governative":0,"Obbligazioni Corporate":0,"Mercati Emergenti":0.4,"Giappone":0.3,"Bitcoin":1}
};

// --- Eventi aggiunta/rimozione ETF ---
document.getElementById("addEtf").addEventListener("click",()=>{
  const ticker = etfTicker.value.trim();
  const name = etfName.value.trim();
  const weight = parseFloat(etfWeight.value);
  const mu = parseFloat(etfMu.value);
  const sigma = parseFloat(etfSigma.value);
  const asset = etfClass.value;
  if(!ticker || !name || isNaN(weight) || isNaN(mu) || isNaN(sigma) || !asset) return;
  etfs.push({ticker,name,weight,mu,sigma,asset});
  renderTable();
  etfTicker.value = etfName.value = etfWeight.value = etfMu.value = etfSigma.value = etfClass.value = "";
});
document.getElementById("clearAll").addEventListener("click",()=>{etfs=[];renderTable();});

// --- Render Table ---
function renderTable(){
  const tbody = document.getElementById("etfTable"); 
  tbody.innerHTML = ""; 
  let sum = 0;
  etfs.forEach((e,i)=>{
    sum += e.weight;
    tbody.innerHTML += `<tr>
      <td>${e.ticker}</td><td>${e.name}</td><td>${e.weight}%</td><td>${e.mu}%</td><td>${e.sigma}%</td><td>${e.asset}</td>
      <td><button onclick="removeEtf(${i})">❌</button></td></tr>`;
  });
  document.getElementById("weightSum").innerText = sum.toFixed(1)+"%";
}
function removeEtf(i){etfs.splice(i,1);renderTable();}

// --- Simulazione Monte Carlo ---
document.getElementById("runMC").addEventListener("click",runSimulation);
function runSimulation(){
  if(etfs.length===0) return;

  const totalWeight = etfs.reduce((acc,e)=>acc+e.weight,0);
  if(Math.abs(totalWeight-100)>0.001){ alert("Errore: la somma dei pesi deve essere 100%"); return;}

  const initialVal=parseFloat(document.getElementById("initial").value)||0;
  const recurringVal=parseFloat(document.getElementById("recurring").value)||0;
  const freqVal=document.getElementById("freq").value;
  const yearsVal=parseInt(document.getElementById("years").value)||1;
  const simsVal=parseInt(document.getElementById("sims").value)||500;
  const T = yearsVal*12;
  const freq = freqSelect(freqVal);

  const weights = etfs.map(e=>e.weight/100);
  const mus = etfs.map(e=>e.mu/100);
  const sigmas = etfs.map(e=>e.sigma/100);
  const assets = etfs.map(e=>e.asset);

  // Matrice correlazione
  const corrMatrix = etfs.map((e,i)=>etfs.map((f,j)=>assetCorr[e.asset][f.asset]));

  const res=[], sampledPaths=[];
  for(let s=0; s<simsVal; s++){
    let val=initialVal;
    const path=[val];

    for(let t=0; t<T; t++){
      if(freq && (t%freq===0)) val+=recurringVal;

      // Generazione rendimenti correlati tramite Cholesky
      const Z = Array(etfs.length).fill(0).map(_=>Math.randomNormal(0,1));
      const L = cholesky(corrMatrix);
      let stepGrowth=0;
      for(let i=0;i<etfs.length;i++){
        let correlated = 0;
        for(let j=0;j<etfs.length;j++) correlated += L[i][j]*Z[j];
        const dt = 1/12;
        const r = Math.exp((mus[i]-0.5*sigmas[i]*sigmas[i])*dt + sigmas[i]*Math.sqrt(dt)*correlated)-1;
        stepGrowth += weights[i]*r;
      }
      val *= (1+stepGrowth);
      path.push(val);
    }
    res.push(val);
    if(s<100) sampledPaths.push(path);
  }
  showResults(res,initialVal,sampledPaths,T);
}

// --- Cholesky decomposition ---
function cholesky(A){
  const n = A.length;
  const L = Array(n).fill(0).map(_=>Array(n).fill(0));
  for(let i=0;i<n;i++){
    for(let j=0;j<=i;j++){
      let sum=0;
      for(let k=0;k<j;k++) sum+=L[i][k]*L[j][k];
      L[i][j] = i===j ? Math.sqrt(A[i][i]-sum) : (1/L[j][j])*(A[i][j]-sum);
    }
  }
  return L;
}

// --- RNG standard normal ---
Math.randomNormal = (mu=0,sigma=1)=>{let u=0,v=0;while(u===0) u=Math.random();while(v===0) v=Math.random();let num=Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);return num*sigma+mu;};
function freqSelect(v){if(v==="monthly") return 1;if(v==="quarterly") return 3;if(v==="yearly") return 12;return 0;}

// --- KPI e grafici ---
function showResults(res,initialVal,paths,T){
  res.sort((a,b)=>a-b); const q=p=>res[Math.floor(p*(res.length-1))];
  const p10 = q(0.1), med = q(0.5), p90 = q(0.9);

  const drawdowns = paths.map(path=>{let peak=path[0],maxDD=0; path.forEach(v=>{if(v>peak) peak=v; const dd=peak-v;if(dd>maxDD) maxDD=dd;}); return maxDD;});
  const maxDD = Math.max(...drawdowns);
  const VaR5 = q(0.05);

  kpiMedian.innerText = fmt.format(med);
  kpiBand.innerText = fmt.format(p10)+" – "+fmt.format(p90);
  kpiDrawdown.innerText = fmt.format(maxDD);
  if(document.getElementById("kpiVaR")) kpiVaR.innerText = fmt.format(VaR5);

  drawPaths(paths,T); 
  drawDist(res,p10,med,p90);
}

// --- Grafici ---
function drawPaths(paths,T){
  const ctx = document.getElementById("pathsChart");
  if(pathsChart) pathsChart.destroy();
  const labels = Array.from({length:T+1},(_,i)=>(i/12).toFixed(1));
  const datasets = paths.map(p=>({data:p,borderColor:`hsl(${Math.random()*360},70%,50%)`,borderWidth:1,pointRadius:0,fill:false}));
  pathsChart = new Chart(ctx,{type:'line',data:{labels,datasets},options:{responsive:true,plugins:{legend:{display:false}},scales:{x:{title:{display:true,text:"Anni"}},y:{title:{display:true,text:"Valore portafoglio (k€)"},ticks:{callback:v=>(v/1000).toFixed(0)+"k€"}}}}});
}

function drawDist(res, p10, med, p90) {
  const ctx = document.getElementById("distChart");
  if (distChart) distChart.destroy();

  const bins = 30;
  const min = res[0], max = res[res.length - 1];
  const width = (max - min) / bins;
  const counts = new Array(bins).fill(0);

  res.forEach(v => {
    counts[Math.min(bins - 1, Math.floor((v - min) / width))]++;
  });

  const labels = counts.map((_, i) => ((min + i * width) / 1000).toFixed(0) + "k€");
  const kde = kdeCalc(res, min, max, 50);

  distChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          type: 'bar',
          label: 'Istogramma',
          data: counts,
          backgroundColor: "#81b8c2ff",
          barPercentage: 1.0,
          categoryPercentage: 1.0,
          order: 1 // barre disegnate per prime
        },
       {
          type: 'line',
          label: 'Densità stimata',
          data: kde.y.map((y, i) => ({ x: kde.x[i] / 1000, y: y * res.length * width })),
          borderColor: "#f71515ff",
          borderWidth: 2,
          fill: false,
          parsing: { xAxisKey: 'x', yAxisKey: 'y' },
          order: 2 
        }
      ]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { display: true, position: "top" }
        /*,
        annotation: {
          annotations: {
            line1: { type: 'line', xMin: p10 / 1000, xMax: p10 / 1000, borderColor: 'red', borderWidth: 1 },
            line2: { type: 'line', xMin: med / 1000, xMax: med / 1000, borderColor: 'blue', borderWidth: 1 },
            line3: { type: 'line', xMin: p90 / 1000, xMax: p90 / 1000, borderColor: 'red', borderWidth: 1 }
          }
        }*/
      },
      scales: {
        x: { type: 'category', title: { display: true, text: "Valore finale (k€)" } },
        y: { title: { display: true, text: "Frequenza" } }
      }
    }
  });
}


function kdeCalc(data,min,max,steps){const n=data.length;const bw=1.06*Math.sqrt(d3.variance(data))*Math.pow(n,-0.2);const xs=Array.from({length:steps},(_,i)=>min+i*(max-min)/steps);const ys=xs.map(x=>{let sum=0;for(const v of data){const u=(x-v)/bw;sum+=Math.exp(-0.5*u*u);}return sum/(n*bw*Math.sqrt(2*Math.PI));});return {x:xs,y:ys};}

function varGet(name){return getComputedStyle(document.body).getPropertyValue(name).trim();}
document.getElementById("toggleTheme").addEventListener("click",()=>{document.body.classList.toggle("light");});
