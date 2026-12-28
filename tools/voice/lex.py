import re
# How to say it, for the voice only. The captions keep the normal spelling.
L={"ACLs":"A C Ls","ACL":"A C L","HNSW":"H N S W","IVFFlat":"I V F flat","ef_search":"E F search","ef_construction":"E F construction","bf16":"B F sixteen","float16":"float sixteen","vLLM":"V L L M","cLang":"C lang","QLoRA":"Q Laura","AdamW":"Adam W","README":"read me","GGUF":"G G U F","PostgreSQL":"Post-gress Q L","Postgres":"Post-gress","JSONB":"Jason B","JSON":"Jason","nginx":"engine X","kubectl":"cube C T L","pytest":"pie test","Redis":"Reddiss","Kafka":"Kahf-ka",
"OSPFv3":"O S P F version three","OSPF":"O S P F","VLANs":"V-lans","VLAN":"V-lan","SLAAC":"slack","ECS":"E C S","IAM":"I A M","EC2":"E C two","utf8mb4":"U T F eight M B four","utf8":"U T F eight","paise":"pie-say","paisa":"pie-sah",
"Asha":"Ah-sha","Ravi":"Rah-vee","InnoDB":"Inno D B","asyncio":"A-sink I O","async":"A-sink","Async":"A-sink","regex":"reg-ex","Databricks":"Data-bricks","dbt":"D B T","IOException":"I O exception","compareTo":"compare to","rollbackFor":"rollback for",
"HttpOnly":"H T T P only","SameSite":"same site","NATed":"natted","PCIe":"P C I E","PowerShell":"power shell","ExStart":"ex-start","BigDecimal":"big decimal","PyIceberg":"pie iceberg","FastMCP":"fast M C P","NoSQL":"no S Q L","DynamoDB":"Dynamo D B","MongoDB":"Mongo D B",
"DuckDB":"duck D B","gRPC":"G R P C","GraphQL":"graph Q L","DMARC":"D mark","DKIM":"D kim","VRRP":"V R R P","PKCE":"pixie","CVSS":"C V S S","CISA":"sissa","EPSS":"E P S S","SIEM":"seem","NETDEV":"net dev","WATCHDOG":"watchdog","WireGuard":"wire guard","LangGraph":"lang graph",
"p50":"P fifty","p95":"P ninety-five","p99":"P ninety-nine","p100":"P one hundred","ATT and CK":"attack","ATT&CK":"attack","MITRE":"miter","IN, IN, IN":"I N, I N, I N","DAG":"dag","OOM":"out of memory","HSRP":"H S R P","MED":"M E D","FRR":"F R R","JPA":"J P A","NAT":"nat","USE":"use","RED":"red","IPv6":"I P version six","IPv4":"I P version four","SYN-ACK":"sin ack","SYN ACK":"sin ack","SYN":"sin","ACK":"ack","Sysmon":"sis-mon","Zeek":"Zeek","UUIDs":"U U I Ds","UUID":"U U I D","BPE":"B P E","LoRA":"Laura","GPT-2":"G P T two","nanochat":"nano chat","softmax":"soft max","ReLU":"ray-loo","GRPO":"G R P O","RAG":"rag","LLMs":"L L Ms","LLM":"L L M","Qwen":"Kwen","FineWeb":"fine web","Colab":"co-lab","logits":"low-jits","logit":"low-jit"}
R=re.compile(r'(?<![A-Za-z0-9])('+'|'.join(re.escape(k) for k in sorted(L,key=len,reverse=True))+r')(?![A-Za-z0-9])')
def say(t):
    t=R.sub(lambda m:L[m.group(1)],t)
    t=t.replace('…',', ').replace('_',' ')
    t=re.sub(r'(\d),(\d{3})',r'\1\2',t);t=t.replace('₹','rupees ').replace('→',' to ').replace('×',' times ').replace('√','square root of ').replace('%',' percent')
    return re.sub(r'\s+',' ',t).strip()
