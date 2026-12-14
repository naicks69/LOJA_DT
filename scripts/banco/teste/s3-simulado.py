"""Prepara e consulta o S3 SIMULADO (moto) do teste controlado. Só para teste.

  python s3-simulado.py preparar <endpoint> <bucket>   -> JSON com as chaves dos usuários
  python s3-simulado.py listar <endpoint> <bucket>     -> objetos do bucket (usa ADMIN_ID/ADMIN_SECRET)

Cria dois usuários: "admin" (tudo) e "gravador", que só pode gravar e ler objetos do bucket
(sem apagar), como a credencial do backup deve ser no armazenamento real.
"""
import json
import os
import sys

import boto3

acao, endpoint, bucket = sys.argv[1:4]
regiao = "us-east-1"


def cliente(servico, chave=None, segredo=None):
    return boto3.client(
        servico,
        endpoint_url=endpoint,
        region_name=regiao,
        aws_access_key_id=chave or "configuracao",
        aws_secret_access_key=segredo or "configuracao",
    )


if acao == "preparar":
    cliente("s3").create_bucket(Bucket=bucket)
    iam = cliente("iam")
    saida = {}
    politicas = {
        "admin": {"Effect": "Allow", "Action": "*", "Resource": "*"},
        "gravador": {
            "Effect": "Allow",
            "Action": ["s3:PutObject", "s3:GetObject"],
            "Resource": f"arn:aws:s3:::{bucket}/*",
        },
    }
    for nome, regra in politicas.items():
        iam.create_user(UserName=nome)
        k = iam.create_access_key(UserName=nome)["AccessKey"]
        iam.put_user_policy(
            UserName=nome,
            PolicyName=f"{nome}-politica",
            PolicyDocument=json.dumps({"Version": "2012-10-17", "Statement": [regra]}),
        )
        saida[nome] = {"id": k["AccessKeyId"], "segredo": k["SecretAccessKey"]}
    print(json.dumps(saida))
elif acao == "listar":
    s3 = cliente("s3", os.environ["ADMIN_ID"], os.environ["ADMIN_SECRET"])
    for o in s3.list_objects_v2(Bucket=bucket).get("Contents", []):
        print(f"{o['Key']}\t{o['Size']}")
